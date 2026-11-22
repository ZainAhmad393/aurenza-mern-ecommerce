const express=require('express');const router=express.Router();const c=require('../controllers/adminOpsController');router.get('/',c.publicContent);module.exports=router;
