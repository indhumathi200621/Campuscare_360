export function validateIdParam(...params) {
  return (req, res, next) => {
    const invalid = params.some((param) => {
      const value = req.params[param];
      return typeof value !== 'string' || !/^[1-9]\d{0,18}$/.test(value) || BigInt(value) > 9223372036854775807n;
    });
    if (invalid) return res.status(400).json({ message: 'A valid numeric resource ID is required.' });
    return next();
  };
}
