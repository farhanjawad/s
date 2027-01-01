import type {
  FoundationBoundary,
  OmrIngest,
  OmrUploadAuthorization,
  OmrUploadAuthorizationResponse,
  PrintReserve,
  PrintReserveResponse,
  PrintVoidReprint,
  QstashWebhook,
  ReservedPaper,
  SignedQrPayload,
} from './contracts.js';

export type Repo2PrintReserve = PrintReserve;
export type Repo2OmrIngest = OmrIngest;
export type Repo2QstashWebhook = QstashWebhook;
export type Repo2FoundationBoundary = FoundationBoundary;
export type DesktopPrintReserve = PrintReserve;
export type DesktopPrintReserveResponse = PrintReserveResponse;
export type DesktopReservedPaper = ReservedPaper;
export type DesktopSignedQrPayload = SignedQrPayload;
export type DesktopPrintVoidReprint = PrintVoidReprint;
export type DesktopOmrUploadAuthorization = OmrUploadAuthorization;
export type DesktopOmrUploadAuthorizationResponse = OmrUploadAuthorizationResponse;
