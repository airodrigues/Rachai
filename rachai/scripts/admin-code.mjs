// Executar no computador do administrador, com o Wrangler conectado à conta de produção.
import { execFileSync } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const last = process.argv[2];
if (!/^\d{4}$/.test(last ?? "")) throw new Error("Informe os quatro últimos dígitos do celular do administrador.");
const root = fileURLToPath(new URL("../", import.meta.url));
const folder = join(homedir(), ".rachai");
mkdirSync(folder, { recursive: true, mode: 0o700 });
const code = randomBytes(16).toString("hex");
const hash = createHash("sha256").update("rachai-admin:" + code).digest("hex");
const t = Date.now();
const expires = t + 60 * 60 * 1000;
// A chave fixa por conta invalida o código anterior. Só o hash vai para a Cloudflare.
const sql = `INSERT INTO invites (id, token_hash, user_id, created_by, kind, expires_at, created_at)
  SELECT 'admin-reset-' || id, '${hash}', id, id, 'reset', ${expires}, ${t} FROM users
  WHERE is_owner = 1 AND substr(phone, -4) = '${last}' AND (SELECT count(*) FROM users WHERE is_owner = 1) = 1
  ON CONFLICT(id) DO UPDATE SET token_hash=excluded.token_hash, expires_at=excluded.expires_at,
  created_at=excluded.created_at, used_at=NULL`;
const wrangler = join(root, "node_modules", "wrangler", "bin", "wrangler.js");
const result = JSON.parse(execFileSync(process.execPath,
  [wrangler, "d1", "execute", "rachai", "--remote", "--json", "--command", sql],
  { cwd: root, encoding: "utf8", windowsHide: true }));
if (!result[0]?.success || result[0].meta.changes !== 1) throw new Error("Não foi possível emitir o código para esse administrador.");
const file = join(folder, "codigo-rachai.txt");
const until = new Date(expires).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" });
writeFileSync(file, [
  code, "", "Rachaí · Código pessoal de recuperação do administrador",
  "Acesse https://rachai.maonarodaweb.com.br/administrador",
  "Use seu celular com DDD e copie a primeira linha para definir um PIN de 6 dígitos.",
  "Válido até " + until + " (Brasília), uma única vez. Não compartilhe o código.",
].join("\r\n"), { mode: 0o600 });
console.log("Código salvo em " + file + ". Validade até " + until + " (Brasília).");
