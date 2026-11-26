@Post('logout-all')
@HttpCode(HttpStatus.OK)
@Header('Cache-Control', 'no-store')
async logoutAll(
  @Req() request: AuthenticatedRequest,

  @Res({ passthrough: true })
  response: Response,
) {
  this.validateBrowser(request);

  const result = await this.authService.logoutAll(
    request.user.id,
  );

  response.clearCookie(
    this.cookieName,
    this.cookieOptions(),
  );

  return result;
}