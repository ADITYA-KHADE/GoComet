const { asyncHandler } = require("../utils/errors");
const routesService = require("../services/routesService");

const getRoutes = asyncHandler(async (req, res) => {
  const { origin, destination, departure_date } = req.query;
  const data = await routesService.getRoutes({ origin, destination, departure_date });
  res.json(data);
});

module.exports = { getRoutes };

