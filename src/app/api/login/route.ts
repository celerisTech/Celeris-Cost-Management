import { NextResponse } from "next/server";
import jwt from "jsonwebtoken";
import bcrypt from "bcrypt";
import getDb from "../../utils/db";
import { LoginSchema } from "../../utils/schemas";
import { rateLimit } from "../../utils/rateLimit";
import { getJwtSecret } from "../../utils/auth";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const validationResult = LoginSchema.safeParse(body);

    if (!validationResult.success) {
      return NextResponse.json(
        { error: "Validation Error", details: validationResult.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const { username, password } = validationResult.data;

    // Rate limit per IP + username (15 attempts/min)
    const ip =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      req.headers.get("x-real-ip") ||
      "anon";
    const limitResult = rateLimit(req, {
      limit: 15,
      windowMs: 60 * 1000,
      identifier: `login:${ip}:${username}`,
    });
    if (limitResult.isRateLimited && limitResult.errorResponse) {
      return limitResult.errorResponse;
    }

    const db = await getDb();

    // Selective indexed point-lookup
    const [rows] = await db.execute(
      `SELECT CM_User_ID, CM_Phone_Number, CM_Password, CM_Company_ID, CM_Role_ID, CM_Is_Active
       FROM ccms_users
       WHERE CM_Phone_Number = ?
       LIMIT 1`,
      [username]
    );

    if (!Array.isArray(rows) || rows.length === 0) {
      return NextResponse.json({ error: "Invalid credentials" }, { status: 401 });
    }

    const user = rows[0] as any;

    // Check active status: only active users can log in
    const statusStr = String(user.CM_Is_Active || "").toLowerCase();
    if (statusStr !== "active" && statusStr !== "1" && statusStr !== "true") {
      return NextResponse.json(
        { error: "Your account is inactive. Please contact your administrator." },
        { status: 403 }
      );
    }

    // Compare password
    const isMatch = await bcrypt.compare(password, user.CM_Password);

    if (!isMatch) {
      return NextResponse.json({ error: "Invalid credentials" }, { status: 401 });
    }

    const secret = getJwtSecret();

    // Sign JWT
    const token = jwt.sign(
      {
        id: user.CM_User_ID,
        user: user.CM_Phone_Number,
        mobile: user.CM_Phone_Number,
        companyId: user.CM_Company_ID,
        role: user.CM_Role_ID,
      },
      secret,
      { expiresIn: "1d" }
    );

    const res = NextResponse.json({
      message: "Login success",
      user: {
        id: user.CM_User_ID,
        mobile: user.CM_Phone_Number,
        companyId: user.CM_Company_ID,
      },
    });

    const isHttps =
      req.headers.get("x-forwarded-proto") === "https" ||
      req.url.startsWith("https://");

    res.cookies.set("ccms_token", token, {
      httpOnly: true,
      secure: isHttps,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24, // 1 day
    });

    return res;
  } catch (error) {
    console.error("Login error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
