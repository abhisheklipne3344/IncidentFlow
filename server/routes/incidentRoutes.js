const router = require('express').Router()
const { isObjectIdOrHexString } = require('mongoose')
const controller = require('../controllers/incidentController')
const HttpError = require('../middleware/HttpError')

router.param('id', (req, res, next, id) => {
  if (!isObjectIdOrHexString(id)) return next(new HttpError(400, 'Invalid incident ID'))
  next()
})

router.route('/').get(controller.list).post(controller.create)
router.route('/:id').get(controller.getOne).patch(controller.update).delete(controller.remove)

module.exports = router
