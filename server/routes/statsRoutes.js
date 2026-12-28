const router = require('express').Router()
const controller = require('../controllers/statsController')

router.get('/', controller.stats)

module.exports = router
