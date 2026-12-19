import { NextRequest, NextResponse } from "next/server";
import getDb from "../../utils/db";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { RowDataPacket } from "mysql2";
import { getJwtSecret } from "../../utils/auth";
import { rateLimit } from "../../utils/rateLimit";
import { getCachedCompany, getGroupedNavLinks } from "../../utils/navLinksCache";

interface UserRow extends RowDataPacket {
  CM_User_ID: string;
  CM_Phone_Number: string;
  CM_Password: string;
  CM_Company_ID: string;
  CM_Role_ID: string;
  CM_Is_Active: string | number;
  CM_Full_Name?: string;
  CM_Email?: string;
  CM_Photo?: string;
}

const BCRYPT_ROUNDS = Number(process.env.BCRYPT_ROUNDS || 10);

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { mobile, action, password } = body;

    if (!action) {
      return NextResponse.json({ error: "Invalid action" }, { status: 400 });
    }

    // Rate-limit auth endpoints per IP + mobile (safe for shared office Wi-Fi / NAT)
    if (action === "login" || action === "check_mobile") {
      const ip =
        request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
        request.headers.get("x-real-ip") ||
        "anon";
      const limitResult = rateLimit(request, {
        limit: 15,
        windowMs: 60 * 1000,
        identifier: `auth:${action}:${ip}:${mobile || "none"}`,
      });
      if (limitResult.isRateLimited && limitResult.errorResponse) {
        return limitResult.errorResponse;
      }
    }

    const db = await getDb();

    if (action === "check_mobile") {
      const [existing] = await db.execute<UserRow[]>(
        `SELECT CM_User_ID, CM_Phone_Number, CM_Full_Name, CM_Email, CM_Company_ID, CM_Role_ID, CM_Is_Active
         FROM ccms_users
         WHERE CM_Phone_Number = ?
         LIMIT 1`,
        [mobile]
      );

      if (!Array.isArray(existing) || existing.length === 0) {
        const res = NextResponse.json(
          { error: "Your Mobile Number Not Registered" },
          { status: 400 }
        );
        res.headers.set("Cache-Control", "no-store");
        return res;
      }
      const res = NextResponse.json({ success: true, user: existing[0] });
      res.headers.set("Cache-Control", "no-store");
      return res;
    } else if (action === "set_password") {
      const hash = await bcrypt.hash(password, BCRYPT_ROUNDS);
      await db.execute(
        "UPDATE ccms_users SET CM_Password = ? WHERE CM_Phone_Number = ? LIMIT 1",
        [hash, mobile]
      );
      const res = NextResponse.json({ success: true });
      res.headers.set("Cache-Control", "no-store");
      return res;
    } else if (action === "login") {
      if (!mobile || !password) {
        return NextResponse.json(
          { error: "Mobile number and password are required." },
          { status: 400 }
        );
      }

      // 1. Single indexed point-lookup on CM_Phone_Number
      const [existing] = await db.execute<UserRow[]>(
        `SELECT *
         FROM ccms_users
         WHERE CM_Phone_Number = ?
         LIMIT 1`,
        [mobile]
      );

      if (!Array.isArray(existing) || existing.length === 0) {
        return NextResponse.json(
          { error: "Invalid login credentials." },
          { status: 400 }
        );
      }

      const rawUser = existing[0] as any;

      // 2. Check active status before expensive bcrypt comparison
      const statusStr = String(rawUser.CM_Is_Active || "").toLowerCase();
      if (statusStr !== "active" && statusStr !== "1" && statusStr !== "true") {
        return NextResponse.json(
          { error: "Your account is inactive. Please contact your administrator." },
          { status: 403 }
        );
      }

      // 3. Run bcrypt.compare in parallel with cached company & navLinks lookups
      //    so DB/cache I/O adds zero extra latency on top of password verification!
      const [isMatch, company, navLinks] = await Promise.all([
        bcrypt.compare(password, rawUser.CM_Password),
        getCachedCompany(rawUser.CM_Company_ID),
        getGroupedNavLinks(rawUser.CM_User_ID, rawUser.CM_Role_ID).catch(() => null),
      ]);

      if (!isMatch) {
        return NextResponse.json(
          { error: "Invalid login credentials." },
          { status: 400 }
        );
      }

      if (!company) {
        return NextResponse.json(
          { error: "Company not found." },
          { status: 404 }
        );
      }

      // 4. Strip password hash before returning user object
      const { CM_Password: _removed, ...safeUser } = rawUser;
      const userWithCompany = {
        ...safeUser,
        company,
      };

      // 5. Create JWT token
      const token = jwt.sign(
        {
          id: rawUser.CM_User_ID,
          mobile: rawUser.CM_Phone_Number,
          companyId: rawUser.CM_Company_ID,
          role: rawUser.CM_Role_ID,
        },
        getJwtSecret(),
        { expiresIn: "1d" }
      );

      const res = NextResponse.json(
        {
          success: true,
          user: userWithCompany,
          navLinks: navLinks || undefined,
        },
        { status: 200 }
      );

      const isHttps =
        request.nextUrl?.protocol === "https:" ||
        request.headers.get("x-forwarded-proto") === "https";

      res.cookies.set({
        name: "ccms_token",
        value: token,
        httpOnly: true,
        secure: isHttps,
        sameSite: "lax",
        path: "/",
        maxAge: 60 * 60 * 24, // 1 day
      });
      res.headers.set("Cache-Control", "no-store");

      return res;
    } else {
      const res = NextResponse.json({ error: "Invalid action" }, { status: 400 });
      res.headers.set("Cache-Control", "no-store");
      return res;
    }
  } catch (error: any) {
    console.error("Login route error:", error);
    const res = NextResponse.json(
      { error: "Failed to login route" },
      { status: 500 }
    );
    res.headers.set("Cache-Control", "no-store");
    return res;
  }
}
