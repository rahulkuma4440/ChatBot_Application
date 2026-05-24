import {Router} from 'express';

const router=Router();

router.post('/log', (req, res) => {
    const payload=req.body;
    console.log('Recieved log:', payload);

    //validation+DB write
    res.status(202).json({msg:"Log accepted"});
})

export default router;