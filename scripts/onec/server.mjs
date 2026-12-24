import { createServer } from "node:http";
import { actions, apply, directory, faults, metadata, profiles, sets } from "./model.mjs";

function page(d) {
  const name = d.profile;
  const path = `/${name}/odata/standard.odata/`;
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
  <title>1C simulator</title><style>
  body{margin:auto;max-width:760px;padding:4vw;color:#182d32;background:#f5f8f8;font:16px/1.5 system-ui}
  h1{letter-spacing:-.04em;margin:10px 0}h2{font-size:18px}small,a{color:#08665e}nav,form{display:flex;flex-wrap:wrap;gap:10px;align-items:center}
  section{background:white;padding:18px 24px;margin:16px 0;border:1px solid #d7e2e2;border-radius:14px}
  summary{cursor:pointer}nav a,input,button,select{background:white;color:inherit;text-transform:capitalize;font:inherit;padding:7px 12px;border:1px solid #d7e2e2;border-radius:8px}
  nav a{text-decoration:none}nav a[aria-current],button:hover{background:#00665d;color:white}button{cursor:pointer}input[type=number]{width:80px}
  table{font-size:14px;text-align:left;border-collapse:collapse;width:100%}td,th{padding:8px;border-bottom:1px solid #eee}section{overflow:auto}
  </style><small>ORG TOOLS / DEVELOPMENT</small><h1>1C simulator</h1>
  <nav>${Object.keys(profiles)
    .map(
      (p) =>
        `<a href="/${p}" ${p === name ? 'aria-current="page"' : ""}>${p === "accounting" ? "Accounting" : p.toUpperCase()}</a>`,
    )
    .join("")}</nav>
  <section><strong>${d.people.length} people · ${d.employees.length} contracts · ${d.fault}</strong>
  <p><a href="${path}$metadata">Metadata</a> · <a href="${path}Catalog_Employees">Employees</a> · <a href="${path}${profiles[name]}">History</a></p>
  <form method="post"><label>People <input name="size" value="${d.people.length}" type="number" min="1" max="20000" required></label>
  <button name="action" value="reset">Reset data</button></form></section>
  <section><h2>Personnel changes</h2>
  <form method="post"><label>Contract <input type="number" min="1" max="${d.employees.length}" name="index" value="1" required></label>
  <label>Effective date <input type="date" name="date" value="${new Date().toISOString().slice(0, 10)}" required></label><div style="width:100%"></div>
  ${actions
    .slice(0, -1)
    .map(
      (a) =>
        `<button name="action" value="${a}" ${a === "cancel" && !d.undo.length ? "disabled" : ""}>${({ cancel: "Undo last change", additional: "Add contract", lead: "Toggle leader", promote: "Change position" })[a] ?? a}</button>`,
    )
    .join("")}</form>
  <h2>Latest events</h2><table><tr><th>Contract</th><th>Person</th><th>Date</th><th>Event</th></tr>
  ${d.history
    .slice(-5)
    .reverse()
    .map((e) => {
      const n = Number(e.Employee_Key.slice(-12));
      const person = d.people[Number(d.employees[n - 1].Person_Key.slice(-12)) - 1];
      return `<tr><td>${n}</td><td>${person.FirstName} ${person.LastName}</td><td>${e.Period.slice(0, 10)}</td><td>${e.Event}</td></tr>`;
    })
    .join("")}</table></section>
  <section><h2>Response simulation</h2><form method="post">${faults.map((f) => `<button name="fault" value="${f}">${f}</button>`).join("")}</form></section></html>`;
}

export function simulator() {
  const db = new Map(Object.keys(profiles).map((p) => [p, directory(p)]));
  return createServer(async (req, res) => {
    const send = (code, data = "", type = "text/plain") => {
      res.writeHead(code, {
        "Content-Type": `${type}; charset=utf-8`,
        "Cache-Control": "no-store",
        "Content-Security-Policy":
          "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'",
      });
      res.end(data);
    };
    try {
      const { pathname, searchParams: q } = new URL(req.url, "http://localhost");
      const [, profile, resource] =
        /^\/(zup|erp|accounting)(?:\/odata\/standard\.odata\/([^/]+(?:\/\$count)?))?$/.exec(
          pathname,
        ) ?? [];
      const d = db.get(profile);
      if (pathname === "/") {
        res.setHeader("Location", "/zup");
        return send(303);
      }
      if (!d) return send(404);
      if (!resource && req.method === "POST") {
        if (
          req.headers.origin !== `http://${req.headers.host}` ||
          !/^((127\.0\.0\.1|localhost):\d+)$/.test(req.headers.host)
        )
          return send(403);
        let body = "";
        for await (const c of req) {
          body += c;
          if (body.length > 1024) return send(413);
        }
        const params = Object.fromEntries(new URLSearchParams(body));
        if (params.fault) params.action = "fault";
        db.set(profile, apply(d, params));
        res.setHeader("Location", `/${profile}`);
        return send(303);
      }
      if (req.method !== "GET") return send(405);
      if (!resource) return send(200, page(d), "text/html");
      if (d.fault === "unavailable") return send(503);
      if (resource === "$metadata") return send(200, metadata(d), "application/xml");
      const tables = sets(d);
      const collection = resource.split("/")[0];
      if (
        !Object.hasOwn(tables, collection) ||
        (collection === "Catalog_Employees" && d.fault === "changed")
      )
        return send(404);
      const skip = Number(q.get("$skip") ?? 0),
        top = Number(q.get("$top") ?? 500);
      if (![skip, top].every((n) => Number.isSafeInteger(n) && n >= 0)) return send(400);
      if (d.fault === "partial" && skip > 0) return send(503);
      const rows = d.fault === "empty" ? [] : tables[collection];
      if (resource.endsWith("/$count")) return send(200, String(rows.length));
      const select = q.get("$select")?.split(",");
      if (select?.some((k) => !Object.hasOwn(tables[collection][0], k))) return send(400);
      const value = rows
        .slice(skip, skip + Math.min(top, 500))
        .map((row) => (select ? Object.fromEntries(select.map((k) => [k, row[k]])) : row));
      const payload = { value, "odata.count": String(rows.length) };
      if (value.length && skip + value.length < rows.length) {
        q.set("$skip", String(skip + value.length));
        payload["odata.nextLink"] = `${pathname}?${q}`;
      }
      const json = JSON.stringify(payload);
      return send(200, d.fault === "truncated" ? json.slice(0, -4) : json, "application/json");
    } catch {
      return send(400, "Invalid scenario. Check the contract and effective date.");
    }
  });
}

if (import.meta.main)
  simulator().listen(8181, "0.0.0.0", () => console.log("1C simulator at http://127.0.0.1:8181"));
