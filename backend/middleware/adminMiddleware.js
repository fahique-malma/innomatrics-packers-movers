import ApiError from "../utils/ApiError.js";

export default function requireAdmin(request, _response, next) {
  if (request.user?.role !== "admin") {
    next(new ApiError(403, "Administrator access required."));
    return;
  }
  next();
}
