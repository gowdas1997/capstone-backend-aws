const express = require('express');
const router  = express.Router();
const { getPool, sql } = require('../db');
require('dotenv').config();

const { S3Client, HeadObjectCommand, GetObjectCommand } = require('@aws-sdk/client-s3');
const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');

const s3 = new S3Client({
  region: process.env.AWS_REGION
});



// ==============================
// GET /api/files — ONLY USER FILES
// ==============================
router.get('/files', async (req, res) => {
  try {
    const pool = await getPool();

    const result = await pool.request()
      .input('userId', sql.Int, req.user.id)
      .query(`
        SELECT *
        FROM files
        WHERE uploaded_by = @userId
        ORDER BY uploaded_at DESC
      `);

    res.json(result.recordset);

  } catch (err) {
    console.error('[Capstone] Files list error:', err.message);
    res.status(500).json({ message: 'Failed to fetch files.' });
  }
});



// ===========================================
// GET /api/files/:id/download — SECURE DOWNLOAD
// ===========================================
router.get('/files/:id/download', async (req, res) => {
  try {
    const pool = await getPool();

    const result = await pool.request()
      .input('fileId', sql.Int, parseInt(req.params.id))
      .input('userId', sql.Int, req.user.id)
      .query(`
        SELECT *
        FROM files
        WHERE id = @fileId AND uploaded_by = @userId
      `);

    if (result.recordset.length === 0) {
      return res.status(403).json({ message: 'Access denied.' });
    }

    const file = result.recordset[0];

    try {
      await s3.send(new HeadObjectCommand({
        Bucket: process.env.S3_BUCKET_NAME,
        Key: file.file_path
      }));
    } catch {
      return res.status(404).json({ message: 'File missing in storage.' });
    }

    const signedUrl = await getSignedUrl(
      s3,
      new GetObjectCommand({
        Bucket: process.env.S3_BUCKET_NAME,
        Key: file.file_path
      }),
      { expiresIn: 900 }
    );

    console.log(`[Capstone] Secure download for user ${req.user.id}: ${file.file_name}`);

    res.json({
      downloadUrl: signedUrl,
      fileName: file.file_name,
      fileSize: file.file_size,
      fileType: file.file_type,
      expiresIn: '15 minutes'
    });

  } catch (err) {
    console.error('[Capstone] Download error:', err.message);
    res.status(500).json({ message: 'Download failed.' });
  }
});



module.exports = router;
