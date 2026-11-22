const test = require('node:test');
const assert = require('node:assert/strict');
const admin = require('../src/middleware/admin');
function response(){return {statusCode:200,body:null,status(code){this.statusCode=code;return this;},json(body){this.body=body;return this;}}}
test('customer is denied access to protected admin middleware',()=>{const req={user:{role:'customer',permissions:[]}};const res=response();let called=false;admin(req,res,()=>{called=true});assert.equal(called,false);assert.equal(res.statusCode,403);});
test('admin role can access protected admin middleware',()=>{const req={user:{role:'admin',permissions:[]}};const res=response();let called=false;admin(req,res,()=>{called=true});assert.equal(called,true);assert.equal(res.statusCode,200);});
test('staff requires the specific permission',()=>{const req={user:{role:'staff',permissions:['inventory.read']}};const denied=response();let called=false;admin.require('orders.write')(req,denied,()=>{called=true});assert.equal(called,false);assert.equal(denied.statusCode,403);const allowed=response();admin.require('inventory.read')(req,allowed,()=>{called=true});assert.equal(called,true);assert.equal(allowed.statusCode,200);});
test('unauthenticated requests are denied',()=>{const res=response();admin({},res,()=>assert.fail('next must not run'));assert.equal(res.statusCode,401);});
