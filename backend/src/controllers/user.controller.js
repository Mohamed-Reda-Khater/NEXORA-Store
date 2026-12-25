'use strict';

const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

function pickAddress(body) {
  return {
    label: body.label || 'Home',
    fullName: body.fullName,
    phone: body.phone,
    street: body.street,
    city: body.city,
    state: body.state || '',
    postalCode: body.postalCode || '',
    country: body.country || 'Egypt',
    isDefault: Boolean(body.isDefault),
  };
}

function clearOtherDefaults(user, keepId) {
  user.addresses.forEach((address) => {
    address.isDefault = keepId ? String(address._id) === String(keepId) : false;
  });
}

// GET /api/users/me/addresses
const listAddresses = asyncHandler(async (req, res) => {
  res.json({ addresses: req.user.addresses });
});

// POST /api/users/me/addresses
const createAddress = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user.id);
  if (user.addresses.length >= 10) throw ApiError.badRequest('You can save up to 10 addresses');

  const address = pickAddress(req.body);
  if (user.addresses.length === 0) address.isDefault = true;

  user.addresses.push(address);
  if (address.isDefault) clearOtherDefaults(user, user.addresses[user.addresses.length - 1]._id);
  await user.save();

  res.status(201).json({ addresses: user.addresses });
});

// PATCH /api/users/me/addresses/:addressId
const updateAddress = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user.id);
  const address = user.addresses.id(req.params.addressId);
  if (!address) throw ApiError.notFound('Address not found');

  Object.assign(address, pickAddress({ ...address.toObject(), ...req.body }));
  if (req.body.isDefault) clearOtherDefaults(user, address._id);
  if (!user.addresses.some((a) => a.isDefault)) address.isDefault = true;

  await user.save();
  res.json({ addresses: user.addresses });
});

// DELETE /api/users/me/addresses/:addressId
const deleteAddress = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user.id);
  const address = user.addresses.id(req.params.addressId);
  if (!address) throw ApiError.notFound('Address not found');

  const wasDefault = address.isDefault;
  address.deleteOne();
  if (wasDefault && user.addresses.length) user.addresses[0].isDefault = true;

  await user.save();
  res.json({ addresses: user.addresses });
});

// PATCH /api/users/me/addresses/:addressId/default
const setDefaultAddress = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user.id);
  const address = user.addresses.id(req.params.addressId);
  if (!address) throw ApiError.notFound('Address not found');

  clearOtherDefaults(user, address._id);
  address.isDefault = true;
  await user.save();

  res.json({ addresses: user.addresses });
});

module.exports = {
  listAddresses,
  createAddress,
  updateAddress,
  deleteAddress,
  setDefaultAddress,
};
