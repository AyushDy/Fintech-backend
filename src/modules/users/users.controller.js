const prisma = require('../../config/prisma');
const { ApiError } = require('../../utils/apiError');
const { asyncHandler } = require('../../utils/asyncHandler');

const getMyProfile = asyncHandler(async (req, res) => {
  const user = await prisma.user.findUnique({
    where: {
      id: req.auth.userId
    },
    select: {
      id: true,
      fullName: true,
      email: true,
      phone: true,
      isVerified: true,
      createdAt: true,
      updatedAt: true
    }
  });

  if (!user) {
    throw new ApiError(404, 'User not found');
  }

  res.json({ user });
});

module.exports = {
  getMyProfile
};
