import { validationResult } from "express-validator";
import ApiError from "../utils/ApiError.js";

export function validateRequest(request, _response, next) {
  const errors = validationResult(request);
  if (errors.isEmpty()) {
    next();
    return;
  }

  next(
    new ApiError(
      422,
      "Request validation failed.",
      errors.array().map(({ path, msg }) => ({
        field: path,
        message: msg,
      }))
    )
  );
}

export function notFound(_request, _response, next) {
  next(new ApiError(404, "API route not found."));
}

export function errorHandler(error, request, response, _next) {
  let statusCode = error.statusCode || 500;
  let message = error.message || "Unexpected server error.";
  let details = error.details;

  if (error.name === "ValidationError") {
    statusCode = 422;
    message = "Request validation failed.";
    details = Object.values(error.errors).map((item) => ({
      field: item.path,
      message: item.message,
    }));
  } else if (error.code === 11000) {
    statusCode = 409;
    message = "A record with that unique value already exists.";
    details = undefined;
  } else if (error.name === "CastError") {
    statusCode = 400;
    message = "Invalid identifier.";
  } else if (error.name === "JsonWebTokenError") {
    statusCode = 401;
    message = "Invalid authentication token.";
  } else if (error.name === "TokenExpiredError") {
    statusCode = 401;
    message = "Authentication token has expired.";
  }

  if (statusCode === 500 && process.env.NODE_ENV !== "test") {
    console.error("API request failed.", {
      method: request.method,
      errorName: error.name || "Error",
      ...(typeof error.code === "number" ? { errorCode: error.code } : {}),
    });
  }
  if (statusCode === 500) {
    message = "Unexpected server error.";
    details = undefined;
  }

  response.status(statusCode).json({
    success: false,
    error: {
      code: statusCode,
      message,
      ...(details ? { details } : {}),
    },
  });
}
