// Configure only the three locations explicitly supplied by the user.
const fs = require('node:fs');
const path = require('node:path');
async function main() {
  const cli = process.env.FIREBASE_TOOLS_MODULE;
  if (!cli) throw new Error('FIREBASE_TOOLS_MODULE is required.');
  const { configstore } = require(path.join(cli, 'lib/configstore'));
  const { getAccessToken } = require(path.join(cli, 'lib/auth'));
  const s = require(path.join(cli, 'lib/scopes'));
  const token = await getAccessToken(configstore.get('tokens')?.refresh_token, [s.OPENID, s.EMAIL, s.FIREBASE_PLATFORM, s.CLOUD_PLATFORM, s.CLOUD_PROJECTS_READONLY]);
  const headers = { Authorization: `Bearer ${token.access_token}`, 'Content-Type': 'application/json' };
  const sites = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../config/attendance-sites.json'), 'utf8'));
  if (sites.length !== 3 || new Set(sites.map(s=>s.id)).size !== 3) throw new Error('Exactly three distinct sites are required.');
  for (const site of sites) {
    if (!['plantation','airport','sst-office'].includes(site.id) || !Number.isFinite(site.latitude) || !Number.isFinite(site.longitude) || Math.abs(site.latitude)>90 || Math.abs(site.longitude)>180 || !Number.isInteger(site.radiusMeters) || site.radiusMeters < 50 || site.radiusMeters > 500 || site.enabled!==true) throw new Error('Invalid location configuration.');
    const url = `https://firestore.googleapis.com/v1/projects/drivers-sst/databases/(default)/documents/sites/${site.id}`;
    const before = await fetch(url,{headers});
    let condition;
    if (before.ok) condition = `currentDocument.updateTime=${encodeURIComponent((await before.json()).updateTime)}`;
    else if (before.status===404) condition='currentDocument.exists=false';
    else throw new Error(`Cannot inspect site ${site.id}: HTTP ${before.status}`);
    const fields = {
      name:{stringValue:site.name}, latitude:{doubleValue:site.latitude}, longitude:{doubleValue:site.longitude},
      radiusMeters:{integerValue:String(site.radiusMeters)}, enabled:{booleanValue:true}
    };
    const saved=await fetch(`${url}?${condition}`,{method:'PATCH',headers,body:JSON.stringify({fields})});
    if(!saved.ok) throw new Error(`Cannot save site ${site.id}: HTTP ${saved.status}`);
    const verified=await fetch(url,{headers});
    if(!verified.ok) throw new Error('Cannot verify saved site.');
    const f=(await verified.json()).fields;
    if(f.name?.stringValue!==site.name || f.enabled?.booleanValue!==true || Number(f.radiusMeters?.integerValue ?? f.radiusMeters?.doubleValue)!==site.radiusMeters || Number(f.latitude?.doubleValue)!==site.latitude || Number(f.longitude?.doubleValue)!==site.longitude) throw new Error('Saved location does not match.');
    console.log(`${site.name}: ${site.latitude}, ${site.longitude}; ${site.radiusMeters} m; enabled and verified.`);
  }
}
main().catch(e=>{console.error(e.message);process.exitCode=1;});
