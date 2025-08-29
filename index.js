import nodemailer from 'nodemailer';
import { fileURLToPath } from 'url';
import path from 'path';
import { Client, Databases, ID, Query } from 'appwrite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export default async ({ req, res, log }) => {
  try {
    const body = JSON.parse(req.body || '{}');
    const query = req.query || {};
    const action = body.action || query.action || 'send';

    const client = new Client()
      .setEndpoint(process.env.APPWRITE_ENDPOINT)
      .setProject(process.env.APPWRITE_PROJECT_ID);

    if (typeof client.setKey === 'function') {
      client.setKey(process.env.APPWRITE_API_KEY);
    } else if (typeof client.setAPIKey === 'function') {
      client.setAPIKey(process.env.APPWRITE_API_KEY);
    }

    const databases = new Databases(client);

    if (action === 'verify') {
      const email = body.email || query.email;
      const code = body.code || query.code;

      if (!email || !code) {
        return res.json({ success: false, error: "Email and code are required for verification" });
      }

      const list = await databases.listDocuments(
        process.env.APPWRITE_DB_ID,
        process.env.APPWRITE_COLLECTION_ID,
        [
          Query.equal('email', email),
          Query.equal('code', code)
        ]
      );

      if (list.total === 0) {
        return res.json({ success: false, error: "Verification code not found or invalid" });
      }

      const doc = list.documents[0];
      const now = new Date();

      if (doc.verified === true) {
        return res.json({ success: false, error: "Code already verified" });
      }

      if (new Date(doc.expiresAt) < now) {
        return res.json({ success: false, error: "Verification code expired" });
      }

      await databases.updateDocument(
        process.env.APPWRITE_DB_ID,
        process.env.APPWRITE_COLLECTION_ID,
        doc.$id,
        { verified: true }
      );

      return res.json({ success: true, message: "Email verified successfully" });
    }

    const email = body.email;
    if (!email) {
      return res.json({ success: false, error: "Email is required" });
    }

    const otpExpirySeconds = parseInt(process.env.OTP_EXPIRY_SECONDS, 10) || 90;
    const code = Math.floor(100000 + Math.random() * 900000).toString();
    const expiresAt = new Date(Date.now() + otpExpirySeconds * 1000).toISOString();

    await databases.createDocument(
      process.env.APPWRITE_DB_ID,
      process.env.APPWRITE_COLLECTION_ID,
      ID.unique(),
      {
        email,
        code,
        expiresAt,
        verified: false
      }
    );

    const baseUrl = process.env.FUNCTION_ENDPOINT || 'https://your-function-endpoint-url';
    const verifyLink = `${baseUrl}?action=verify&email=${encodeURIComponent(email)}&code=${encodeURIComponent(code)}`;

    // Gmail-Safe HTML Template
    let htmlContent = `
<!DOCTYPE html>
<html>
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Email Verification</title>
  </head>
  <body style="margin:0; padding:0; background-color:#f5f5f5; font-family: poppins, sans-serif;">
    <table width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#f5f5f5">
      <tr>
        <td align="center" style="padding:40px 0;">
          <table width="600" cellpadding="0" cellspacing="0" border="0" bgcolor="#ffffff" style="border-radius:8px; overflow:hidden;">
            
            <!-- Header -->
            <tr>
              <td align="center"">
                <img src="https://api.builder.io/api/v1/image/assets/TEMP/b15245d9-d071-4d95-b054-b561ee66f587" alt="Logo" width="610" height="auto" style="display:block;">
              </td>
            </tr>

            <!-- Title -->
            <tr>
              <td  style="padding:30px 20px 10px 20px; font-size:24px; font-weight:bold; color:#191919;">
                One step away from going Loco 🚀
              </td>
            </tr>

            <tr>
              <td  style="padding:10px 40px; font-size:14px; color:#444;">
                Hello <strong>${email.split('@')[0]}</strong>,<br><br>
                Welcome to Loco AI! We're excited to have you on board.<br><br>
                This is your verification code:
              </td>
            </tr>

            <!-- Verification Code -->
            <tr>
              <td align="center" style="padding:20px;">
                <table cellpadding="0" cellspacing="0" border="0" bgcolor="#f0f0f0" style="border-radius:8px;">
                  <tr>
                    <td align="center" style="font-size:24px; font-weight:bold; color:#191919; letter-spacing:6px; padding:15px 40px;">
                      ${code}
                    </td>
                  </tr>
                </table>
                <div style="padding-top:10px; font-size:12px; color:#666;">
                  Code will expire in ${Math.floor(otpExpirySeconds / 60)}:${(otpExpirySeconds % 60).toString().padStart(2, '0')} mins
                </div>
              </td>
            </tr>

            <!-- CTA Button -->
            <tr>
              <td align="center" style="padding:12px;">
                <a href="${verifyLink}" target="_blank" style="background-color:#191919; color:#ffffff; padding:12px 435px; text-decoration:none; border-radius:12px; font-weight:500; font-size:16px; display:inline-block;">
                  Verify Email
                </a>
              </td>
            </tr>

            <!-- Footer -->
             <tr>
             <!-- 
             <td align="center" style="padding:20px; font-size:12px; color:#888; border-top:1px solid #eee;">
                See you inside!<br>
                <strong>Team Design Duh!</strong><br><br>
                Need help? Contact us at <a href="mailto:support@locoai.tech" style="color:#191919; text-decoration:none;">support@locoai.tech</a>
               </td>

               -->
    
            <td  style="padding:20px; font-size:14px; color:#191919; border-top:0.6px solid rgba(25, 25, 25, 0.15); line-height:normal;">
                See you inside!<br>
                <strong>Team Design Duh!</strong>
                // <hr style="margin:20px 0; width: 530px; height: 0.6px; background-color: rgba(25, 25, 25, 0.15); border: none;">
                <div style="font-family: Poppins; font-size: 14px;font-style: normal; font-weight: 500; line-height: normal; color: rgba(25, 25, 25, 0.60);">
                 Need Help ? 
                 </div>
                 
            </td>
          </tr>

        </table>
      </td>
      </tr>
    </table>
  </body>
</html>
`;

    const transporter = nodemailer.createTransport({
      host: "smtp-relay.brevo.com",
      port: 587,
      secure: false,
      auth: {
        user: process.env.BREVO_USER,
        pass: process.env.BREVO_PASS
      }
    });

    await transporter.sendMail({
      from: '"Loco AI Support" <support@locoai.tech>',
      to: email,
      subject: "Welcome to Loco AI!",
      html: htmlContent
    });

    log("Email sent to " + email);
    return res.json({ success: true });
  } catch (err) {
    log("Error: " + err.message);
    return res.json({ success: false, error: err.message });
  }
};
