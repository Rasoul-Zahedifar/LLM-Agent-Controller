def verification_html(code: str, expires_minutes: int) -> str:
    return f"""<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f4f6fb;font-family:Arial,Helvetica,sans-serif;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f4f6fb;padding:40px 16px;">
    <tr><td align="center">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;background:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 8px 32px rgba(37,117,252,0.12);">
        <tr>
          <td style="background:linear-gradient(135deg,#2575fc 0%,#1a5bb8 100%);padding:32px 40px;text-align:center;">
            <p style="margin:0;font-size:13px;letter-spacing:2px;text-transform:uppercase;color:rgba(255,255,255,0.75);">Email Verification</p>
            <h1 style="margin:12px 0 0;font-size:24px;font-weight:700;color:#ffffff;">Confirm Your Email</h1>
          </td>
        </tr>
        <tr>
          <td style="padding:40px;">
            <p style="margin:0 0 16px;font-size:16px;line-height:1.6;color:#444;">Hello,</p>
            <p style="margin:0 0 28px;font-size:16px;line-height:1.6;color:#444;">
              Thank you for signing up. Please use the verification code below to complete your registration:
            </p>
            <div style="background:#f0f5ff;border:2px dashed #2575fc;border-radius:12px;padding:24px;text-align:center;margin-bottom:28px;">
              <p style="margin:0 0 8px;font-size:12px;letter-spacing:1.5px;text-transform:uppercase;color:#2575fc;font-weight:600;">Your Code</p>
              <p style="margin:0;font-size:40px;font-weight:700;letter-spacing:10px;color:#1a5bb8;font-family:'Courier New',Courier,monospace;">{code}</p>
            </div>
            <p style="margin:0 0 8px;font-size:14px;line-height:1.6;color:#777;">
              This code expires in <strong style="color:#444;">{expires_minutes} minutes</strong>.
              Do not share it with anyone.
            </p>
            <hr style="border:none;border-top:1px solid #eee;margin:32px 0;">
            <p style="margin:0;font-size:13px;line-height:1.7;color:#999;">
              If you did not request this email, we sincerely apologize for the inconvenience.
              Please disregard this message - no action is required on your part.
            </p>
          </td>
        </tr>
        <tr>
          <td style="background:#f9fafb;padding:20px 40px;text-align:center;border-top:1px solid #eee;">
            <p style="margin:0;font-size:12px;color:#bbb;">&copy; LLM Agent Controller</p>
          </td>
        </tr>
      </table>
    </td></tr>
  </table>
</body>
</html>"""


def verification_plain(code: str, expires_minutes: int) -> str:
    return (
        f"Confirm Your Email\n\n"
        f"Your verification code: {code}\n\n"
        f"This code expires in {expires_minutes} minutes. Do not share it with anyone.\n\n"
        f"If you did not request this email, we sincerely apologize for the inconvenience. "
        f"Please disregard this message - no action is required on your part."
    )


def password_reset_html(reset_link: str, expires_minutes: int) -> str:
    return f"""<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f4f6fb;font-family:Arial,Helvetica,sans-serif;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f4f6fb;padding:40px 16px;">
    <tr><td align="center">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;background:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 8px 32px rgba(37,117,252,0.12);">
        <tr>
          <td style="background:linear-gradient(135deg,#2575fc 0%,#1a5bb8 100%);padding:32px 40px;text-align:center;">
            <p style="margin:0;font-size:13px;letter-spacing:2px;text-transform:uppercase;color:rgba(255,255,255,0.75);">Password Reset</p>
            <h1 style="margin:12px 0 0;font-size:24px;font-weight:700;color:#ffffff;">Create a New Password</h1>
          </td>
        </tr>
        <tr>
          <td style="padding:40px;">
            <p style="margin:0 0 16px;font-size:16px;line-height:1.6;color:#444;">Hello,</p>
            <p style="margin:0 0 28px;font-size:16px;line-height:1.6;color:#444;">
              We received a request to reset your password. Use the button below to choose a new password.
            </p>
            <p style="margin:0 0 28px;text-align:center;">
              <a href="{reset_link}" style="display:inline-block;background:#2575fc;color:#ffffff;text-decoration:none;border-radius:8px;padding:14px 24px;font-weight:700;">
                Reset Password
              </a>
            </p>
            <p style="margin:0 0 8px;font-size:14px;line-height:1.6;color:#777;">
              This link expires in <strong style="color:#444;">{expires_minutes} minutes</strong>.
              If the button does not work, copy and paste this link into your browser:
            </p>
            <p style="margin:0;font-size:13px;line-height:1.7;color:#2575fc;word-break:break-all;">{reset_link}</p>
            <hr style="border:none;border-top:1px solid #eee;margin:32px 0;">
            <p style="margin:0;font-size:13px;line-height:1.7;color:#999;">
              If you did not request this email, you can safely ignore it and your password will stay the same.
            </p>
          </td>
        </tr>
        <tr>
          <td style="background:#f9fafb;padding:20px 40px;text-align:center;border-top:1px solid #eee;">
            <p style="margin:0;font-size:12px;color:#bbb;">&copy; LLM Agent Controller</p>
          </td>
        </tr>
      </table>
    </td></tr>
  </table>
</body>
</html>"""


def password_reset_plain(reset_link: str, expires_minutes: int) -> str:
    return (
        f"Create a New Password\n\n"
        f"Use this link to reset your password:\n{reset_link}\n\n"
        f"This link expires in {expires_minutes} minutes.\n\n"
        f"If you did not request this email, you can safely ignore it and your password will stay the same."
    )
