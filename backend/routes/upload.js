const express  = require('express');
const multer   = require('multer');
const path     = require('path');
const router   = express.Router();
const { getPool, sql } = require('../db');
require('dotenv').config();

const { S3Client, PutObjectCommand } = require('@aws-sdk/client-s3');
const { SNSClient, PublishCommand } = require('@aws-sdk/client-sns');

const s3 = new S3Client({
  region: process.env.AWS_REGION
});

const sns = new SNSClient({
  region: process.env.AWS_REGION
});

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 100 * 1024 * 1024 }
});

router.post('/upload', upload.single('file'), async (req, res) => {
  console.log("🚀 UPLOAD API HIT");
  console.log("REQ USER:", req.user);

  if (!req.file) {
    return res.status(400).json({ message: 'No file uploaded.' });
  }

  try {
    const fileName = Date.now() + '-' + req.file.originalname;

    // =========================
    // DEBUG LOGS
    // =========================
    console.log('S3_BUCKET_NAME:', process.env.S3_BUCKET_NAME);
    console.log('AWS_REGION:', process.env.AWS_REGION);
    console.log('Uploading key:', fileName);

    // =========================
    // 1. Upload to S3
    // =========================
    await s3.send(new PutObjectCommand({
      Bucket: process.env.S3_BUCKET_NAME,
      Key: fileName,
      Body: req.file.buffer,
      ContentType: req.file.mimetype
    }));

    console.log('[Capstone] S3 SUCCESS:', fileName);

    // =========================
    // 2. Save file metadata to DB
    // =========================
    const pool = await getPool();

    await pool.request()
      .input('fileName',   sql.NVarChar, req.file.originalname)
      .input('fileSize',   sql.BigInt,   req.file.size)
      .input('fileType',   sql.NVarChar, path.extname(req.file.originalname))
      .input('filePath',   sql.NVarChar, fileName)
      .input('uploadedBy', sql.Int,      req.user.id)
      .query(`
        INSERT INTO files (file_name, file_size, file_type, file_path, uploaded_by)
        VALUES (@fileName, @fileSize, @fileType, @filePath, @uploadedBy)
      `);

    console.log('[Capstone] DB SUCCESS');

    // =========================
    // 3. Fetch user email + username
    // =========================
    const userResult = await pool.request()
      .input('id', sql.Int, req.user.id)
      .query('SELECT email, username FROM users WHERE id = @id');

    const userData = userResult.recordset[0] || {};

    const userEmail = userData.email || '';
    let userName    = userData.username || '';

    if (!userName || userName.trim() === '') {
      if (userEmail) {
        userName = userEmail.split('@')[0];
      } else {
        userName = 'User';
      }
    }

    if (!userEmail) {
      console.error("❌ ERROR: userEmail is missing from DB!");
    }

    // =========================
    // 4. Prepare SNS Message
    // =========================
    const record = {
      fileName:   req.file.originalname,
      fileSize:   req.file.size,
      fileType:   path.extname(req.file.originalname),
      filePath:   fileName,
      uploadedBy: req.user.id,
      userEmail:  userEmail,
      userName:   userName,
      uploadedAt: new Date().toISOString()
    };

    console.log("FINAL RECORD SENT TO SNS:", record);

    // =========================
    // 5. Publish to SNS
    // =========================
    try {
      const result = await sns.send(new PublishCommand({
        TopicArn: process.env.SNS_TOPIC_ARN,
        Message: JSON.stringify(record)
      }));

      console.log('[Capstone] SNS SUCCESS:', result.MessageId);

    } catch (snsErr) {
      console.error('[Capstone] SNS ERROR:', snsErr.message);
    }

    // =========================
    // 6. Response
    // =========================
    res.status(200).json({ message: 'File uploaded successfully!' });

  } catch (err) {
    console.error('[Capstone] ERROR:', err.message);
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
