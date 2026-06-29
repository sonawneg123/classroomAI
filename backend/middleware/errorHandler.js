const multer = require('multer');

function errorHandler(err, req, res, next) {
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(413).json({ message: 'File is too large.' });
    }
    return res.status(400).json({ message: err.message });
  }

  if (err) {
    console.error('Unhandled error:', err);
    return res.status(err.statusCode || 500).json({
      message: err.message || 'Something went wrong on the server.',
    });
  }
  next();
}

module.exports = errorHandler;
