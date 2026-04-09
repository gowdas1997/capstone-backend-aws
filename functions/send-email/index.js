const nodemailer = require('nodemailer');

const transporter = nodemailer.createTransport({
  host: 'smtp.gmail.com',
  port: 587,
  secure: false,
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS
  }
});

exports.handler = async (event) => {
  try {
    for (const record of event.Records) {
      const body = JSON.parse(record.body);

      const data = body.Message
        ? JSON.parse(body.Message)
        : body;

      console.log('Received:', data);

      await transporter.sendMail({
        from: process.env.EMAIL_USER,
        to: data.userEmail,
        subject: 'File Uploaded Successfully.',
        html: `
        <div style="font-family: Arial, sans-serif; background-color: #f4f6f8; padding: 20px;">
          <div style="max-width: 600px; margin: auto; background: #ffffff; border-radius: 10px; padding: 25px; box-shadow: 0 4px 10px rgba(0,0,0,0.1);">

            <h2 style="color: #4CAF50; text-align: center;">File Upload Successful</h2>

            <p>Hi <strong>${data.userName || 'User'}</strong>,</p>

            <p>Your file has been uploaded successfully. Below are the details:</p>

            <div style="background:#f9fafb;padding:15px;border-radius:8px;">
              <p><strong>File Name:</strong> ${data.fileName}</p>
              <p><strong>Uploaded At:</strong> ${new Date().toLocaleString()}</p>
            </div>

            <p>You can now access your file from the application dashboard.</p>

            <hr />

            <p style="font-size:12px;color:#888;text-align:center;">
              This is an automated message from <b>Capstone Application</b>.
            </p>

          </div>
        </div>
        `
      });
    }

    return { statusCode: 200 };

  } catch (error) {
    console.error('Error sending email:', error);
    throw error;
  }
};
