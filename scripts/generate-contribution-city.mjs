// Generates a live isometric contribution city from GitHub's contribution calendar.
const login = "ArshvirSk";
const token = process.env.CONTRIBUTIONS_TOKEN;
if (!token) throw new Error("CONTRIBUTIONS_TOKEN is required (PAT with read:user)");

const to = new Date();
const from = new Date(to.getTime() - 364 * 24 * 60 * 60 * 1000);
const query = `
  query($login: String!, $from: DateTime!, $to: DateTime!) {
    user(login: $login) {
      contributionsCollection(from: $from, to: $to) {
        contributionCalendar {
          totalContributions
          weeks {
            contributionDays { date contributionCount weekday }
          }
        }
      }
    }
  }`;
const response = await fetch("https://api.github.com/graphql", {
  method: "POST",
  headers: {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
    "User-Agent": "contribution-city-generator"
  },
  body: JSON.stringify({ query, variables: { login, from: from.toISOString(), to: to.toISOString() } })
});
if (!response.ok) throw new Error(`GitHub GraphQL HTTP ${response.status}: ${await response.text()}`);
const payload = await response.json();
if (payload.errors?.length) throw new Error(payload.errors.map(e => e.message).join("; "));
const calendar = payload.data?.user?.contributionsCollection?.contributionCalendar;
if (!calendar) throw new Error(`No contribution calendar returned for ${login}`);

const days = calendar.weeks.flatMap(w => w.contributionDays);
const total = calendar.totalContributions;
const active = days.filter(d => d.contributionCount > 0).length;
const busiest = days.reduce((a, b) => b.contributionCount > a.contributionCount ? b : a, days[0]);
const max = Math.max(1, ...days.map(d => d.contributionCount));
const fmt = n => n.toLocaleString("en-US");
const esc = s => String(s).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");

const width = 1500, height = 510;
const ox = 365, oy = 105;
const wx = 15.3, wy = 5.4, dx = 8.2, dy = -6.4, unit = 3.25;
const barW = 11.6, barD = 5.2;
const palette = ["#073d39", "#087b70", "#0ca58f", "#19c5a7", "#64f2d1"];
const poly = pts => pts.map(p => p.join(",")).join(" ");
const parts = [];
parts.push(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 1500 510" role="img" aria-labelledby="title desc">
<title id="title">ArshvirSk GitHub Contribution City</title>
<desc id="desc">${fmt(total)} GitHub contributions in the last year, rendered as an isometric city.</desc>
<defs>
  <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#004b45"/><stop offset="1" stop-color="#002e2c"/></linearGradient>
  <linearGradient id="glow" x1="0" y1="0" x2="1" y2="0"><stop stop-color="#3af0c4" stop-opacity=".0"/><stop offset=".5" stop-color="#3af0c4" stop-opacity=".13"/><stop offset="1" stop-color="#3af0c4" stop-opacity="0"/></linearGradient>
  <filter id="shadow" x="-30%" y="-30%" width="160%" height="180%"><feGaussianBlur stdDeviation="12"/></filter>
</defs>
<rect width="1500" height="510" rx="28" fill="url(#bg)"/>
<rect width="1500" height="510" rx="28" fill="url(#glow)"/>
<path d="M320 80 L1420 80 M320 420 L1420 420" stroke="#8cebd5" stroke-opacity=".10"/>
<text x="66" y="82" fill="#67e8ca" font-family="Inter,Arial,sans-serif" font-size="17" font-weight="700" letter-spacing="3">CONTRIBUTION CITY</text>
<text x="64" y="153" fill="#effff9" font-family="Inter,Arial,sans-serif" font-size="68" font-weight="750">${fmt(total)}</text>
<text x="68" y="190" fill="#c0e8de" font-family="Inter,Arial,sans-serif" font-size="19">contributions in the last year</text>
<text x="68" y="251" fill="#74dfc6" font-family="Inter,Arial,sans-serif" font-size="14" font-weight="700" letter-spacing="1.6">ACTIVE DAYS</text>
<text x="68" y="282" fill="#effff9" font-family="Inter,Arial,sans-serif" font-size="29" font-weight="650">${fmt(active)}</text>
<text x="68" y="333" fill="#74dfc6" font-family="Inter,Arial,sans-serif" font-size="14" font-weight="700" letter-spacing="1.6">BUSIEST DAY</text>
<text x="68" y="364" fill="#effff9" font-family="Inter,Arial,sans-serif" font-size="29" font-weight="650">${busiest?.contributionCount ?? 0}</text>
<text x="68" y="390" fill="#c0e8de" font-family="Inter,Arial,sans-serif" font-size="15">${busiest?.date ?? ""}</text>
<text x="68" y="466" fill="#8fc8bb" font-family="Inter,Arial,sans-serif" font-size="14">@ArshvirSk · github.com/ArshvirSk</text>
<g opacity=".28" filter="url(#shadow)"><ellipse cx="895" cy="360" rx="470" ry="48" fill="#00e0b0"/></g>`);

const ordered = [...days].sort((a,b) => a.date.localeCompare(b.date));
for (let i = 0; i < ordered.length; i++) {
  const day = ordered[i];
  const week = Math.floor(i / 7);
  const weekday = i % 7;
  const count = day.contributionCount;
  const h = count === 0 ? 1.5 : Math.max(3, Math.min(24, count / max * 24));
  const x = ox + week * wx + weekday * dx;
  const y = oy + week * wy + weekday * dy;
  const z = h * unit;
  const top = [[x,y-z],[x+barW,y-z],[x+barW+barD,y-z+dy*.7],[x+barD,y-z+dy*.7]];
  const front = [[x,y-z],[x+barW,y-z],[x+barW,y],[x,y]];
  const side = [[x+barW,y-z],[x+barW+barD,y-z+dy*.7],[x+barW+barD,y+dy*.7],[x+barW,y]];
  const level = count === 0 ? 0 : count / max < .25 ? 1 : count / max < .5 ? 2 : count / max < .75 ? 3 : 4;
  const [c0,c1,c2] = [palette[Math.max(0,level-1)], palette[level], palette[Math.min(4,level+1)]];
  const title = `${day.date}: ${count} contribution${count === 1 ? "" : "s"}`;
  parts.push(`<g><title>${esc(title)}</title>
    <polygon points="${poly(front)}" fill="${c0}" opacity="${count ? .96 : .35}"/>
    <polygon points="${poly(side)}" fill="${c1}" opacity="${count ? .9 : .28}"/>
    <polygon points="${poly(top)}" fill="${c2}" opacity="${count ? 1 : .22}"/>
  </g>`);
}
parts.push(`<text x="1420" y="466" text-anchor="end" fill="#8fc8bb" font-family="Inter,Arial,sans-serif" font-size="13">Updated ${to.toISOString().slice(0,10)} · public GitHub activity</text></svg>`);

const fs = await import("node:fs/promises");
await fs.mkdir("assets", { recursive: true });
await fs.writeFile("assets/contribution-city.svg", parts.join("\n"), "utf8");
console.log(`Generated city: ${total} contributions, ${active} active days, busiest ${busiest?.date}`);
