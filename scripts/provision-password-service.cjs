// Dedicated least-privilege Firebase Auth identity for the authorised Cloudflare service.
// No service-account key is printed or added to app/desktop resources.
const fs = require('node:fs');
const path = require('node:path');
const project = 'drivers-sst', accountId = 'sst-admin-password', roleId = 'sstPasswordOperator';
const email = `${accountId}@${project}.iam.gserviceaccount.com`;
async function main() {
  const cli = process.env.FIREBASE_TOOLS_MODULE;
  if (!cli) throw new Error('FIREBASE_TOOLS_MODULE is required.');
  const { configstore } = require(path.join(cli,'lib/configstore'));
  const { getAccessToken } = require(path.join(cli,'lib/auth'));
  const s = require(path.join(cli,'lib/scopes'));
  const token = await getAccessToken(configstore.get('tokens')?.refresh_token,[s.OPENID,s.EMAIL,s.FIREBASE_PLATFORM,s.CLOUD_PLATFORM,s.CLOUD_PROJECTS_READONLY]);
  const headers={Authorization:`Bearer ${token.access_token}`,'Content-Type':'application/json'};
  async function call(url,method='GET',body) {
    const response=await fetch(url,{method,headers,body:body?JSON.stringify(body):undefined});
    if(response.status===404)return null;
    if(!response.ok) {
      const result=await response.json().catch(()=>({}));
      throw new Error(`Google IAM HTTP ${response.status}: ${result.error?.status||'request failed'}`);
    }
    return response.json();
  }
  const roleName=`projects/${project}/roles/${roleId}`;
  const permissions=['firebaseauth.users.get','firebaseauth.users.update'];
  let role=await call(`https://iam.googleapis.com/v1/${roleName}`);
  if(!role) role=await call(`https://iam.googleapis.com/v1/projects/${project}/roles`,'POST',{roleId,role:{title:'SST password operations',description:'Read and update Firebase Auth users for the SST Cloudflare password endpoint. No database or billing permissions.',includedPermissions:permissions,stage:'GA'}});
  if(role.deleted || JSON.stringify([...role.includedPermissions].sort())!==JSON.stringify([...permissions].sort())) throw new Error('Existing IAM role has different permissions; stopped.');
  const accountUrl=`https://iam.googleapis.com/v1/projects/${project}/serviceAccounts/${encodeURIComponent(email)}`;
  let account=await call(accountUrl);
  if(!account) account=await call(`https://iam.googleapis.com/v1/projects/${project}/serviceAccounts`,'POST',{accountId,serviceAccount:{displayName:'SST Cloudflare password service',description:'Dedicated identity for administrator-authorised password updates only.'}});
  if(account.email!==email || account.projectId!==project)throw new Error('Unexpected service identity.');
  const policyUrl=`https://cloudresourcemanager.googleapis.com/v1/projects/${project}`;
  const policy=await call(`${policyUrl}:getIamPolicy`,'POST',{options:{requestedPolicyVersion:3}});
  const member=`serviceAccount:${email}`;
  let binding=policy.bindings?.find(b=>b.role===roleName&&!b.condition);
  if(!binding?.members?.includes(member)) {
    policy.bindings ||= [];
    if(!binding){binding={role:roleName,members:[]};policy.bindings.push(binding);}
    binding.members.push(member);
    await call(`${policyUrl}:setIamPolicy`,'POST',{policy});
  }
  const directory=path.resolve(__dirname,'../.local/cloudflare');
  fs.mkdirSync(directory,{recursive:true,mode:0o700});
  const file=path.join(directory,'firebase-worker-service-account.json');
  if(fs.existsSync(file)) {
    const saved=JSON.parse(fs.readFileSync(file,'utf8'));
    if(saved.client_email!==email || saved.project_id!==project)throw new Error('Existing private credential belongs to another project; stopped.');
  } else {
    const key=await call(`${accountUrl}/keys`,'POST',{privateKeyType:'TYPE_GOOGLE_CREDENTIALS_FILE',keyAlgorithm:'KEY_ALG_RSA_2048'});
    const contents=Buffer.from(key.privateKeyData,'base64');
    const parsed=JSON.parse(contents.toString('utf8'));
    if(parsed.client_email!==email || parsed.project_id!==project)throw new Error('Unexpected generated credential.');
    fs.writeFileSync(file,contents,{mode:0o600,flag:'wx'});
  }
  console.log('Dedicated Firebase Auth identity prepared for drivers-sst with user read/update permissions only.');
  console.log('Private credential stored under .local/cloudflare with restricted permissions; never bundled with desktop or Android.');
}
main().catch(error=>{console.error(error.message);process.exitCode=1;});
