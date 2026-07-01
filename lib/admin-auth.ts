export function checkAdmin(req: Request): boolean {
  const senha = req.headers.get("x-admin-password");
  return !!senha && senha === process.env.ADMIN_PASSWORD;
}
