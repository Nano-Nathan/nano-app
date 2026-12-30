import { AUTH_PATH } from '@nano-app/core/const';
import ApiController from '../utils/ApiController';
import { LINK_PARAMS } from './const';
import type { ApiMessage } from '@nano-app/frontend';
import type { ApiResponse, MessageType } from '@nano-app/core/types/api';
import type { NanoObject } from '@nano-app/core/types/objects';
import type { LoginMode, LoginValues } from '../types/login';

/** Better Auth of the api store: sign-in (email or a provider), sign-up, invitation, first sign-in, password reset and sign-out, and where they lead */
export default class AuthController extends ApiController {
  /** Path of its state: its mode */
  protected root = '/auth';
  /** Better Auth method of `signIn` and `signUp` (`email` by default) */
  protected kind = 'email';
  /** Path it goes to once signed in or signed up: the prop `home`, `/` by default */
  protected home: string = this.props.home ?? '/';
  /** Path it goes to once signed out: the prop `login`, `/login` by default */
  protected login: string = this.props.login ?? '/login';
  /** Token of a reset link: the prop `token`, the page's `?token=` */
  protected token: string | undefined = this.props.token;
  /** Token of an invitation: the prop `invitation`, the page's `?invitation=` */
  protected invitation: string | undefined = this.props.invitation;
  /** Token that confirms the email of the initial admin: the prop `confirm`, the page's `?confirm=` */
  protected confirm: string | undefined = this.props.confirm;

  /** Drops a link's token (`?token=`, `?invitation=`, `?confirm=`) from the url and shows the error a provider came back with (`?error=`) */
  public onMount(): void {
    // Nothing to read without a token or an error in the url
    const oSearch = new URLSearchParams(location.search);
    const sError = oSearch.get('error');
    if (!LINK_PARAMS.some(sName => oSearch.has(sName))) return;

    // Drops them from the url at once
    history.replaceState(null, '', location.pathname);

    // An error shows its key among the messages of the api store
    if (sError) this.notify(`nano.auth.${sError}`, 'error');
  }

  /** Its mode: the one shown, else the one its link opens, `signIn` without one; only the first sign-in while the prop `setup` says it is pending */
  public mode(): LoginMode {
    const sMode: LoginMode | undefined = this.get('/mode');
    if (this.props.setup) return this.confirm && sMode !== 'setup' ? 'confirm' : 'setup';
    if (sMode) return sMode;
    if (this.token) return 'reset';
    return this.invitation ? 'accept' : 'signIn';
  }

  /** Shows a mode */
  public show(sMode: LoginMode): void {
    this.set('/mode', sMode);
  }

  /** Better Auth's sign-in of a kind (`social` with a `provider`), then where it leads */
  public signIn(oBody: NanoObject, sKind: string = this.kind): Promise<ApiResponse> {
    return this.enter(`${AUTH_PATH}/sign-in/${sKind}`, oBody);
  }

  /** Better Auth's sign-in with a provider, which signs up with the invitation of the link */
  public signInWith(sProvider: string): Promise<ApiResponse> {
    const additionalData = this.invitation && { invitation: this.invitation };
    return this.signIn({ provider: sProvider, additionalData }, 'social');
  }

  /** Better Auth's sign-up of a kind, then where it leads */
  public signUp(oBody: NanoObject, sKind: string = this.kind): Promise<ApiResponse> {
    return this.enter(`${AUTH_PATH}/sign-up/${sKind}`, oBody);
  }

  /** Sends the body, coming back from a provider to `home`, or to this page on an error, and goes where a success leads */
  private async enter(sPath: string, oBody: NanoObject): Promise<ApiResponse> {
    // Sends it with the pages a provider comes back to
    const oResponse = await this.POST(sPath, {
      ...oBody,
      callbackURL: this.home,
      errorCallbackURL: location.pathname,
    });

    // The link that confirms an email goes on once signed in; else a provider's page (its `url`), or home
    if (!oResponse.success) return oResponse;
    if (this.confirm) this.show('confirm');
    else this.router.push(oResponse.result?.url ?? this.home);
    return oResponse;
  }

  /** Better Auth's sign-out, then `login` */
  public async signOut(): Promise<ApiResponse> {
    // Signs out, and goes to the login on a success
    const oResponse = await this.POST(`${AUTH_PATH}/sign-out`, {});
    if (oResponse.success) this.router.push(this.login);
    return oResponse;
  }

  /** Asks Better Auth to mail a link to reset the password, to `login` of this origin; then sign-in */
  public async requestReset(sEmail: string): Promise<ApiResponse> {
    const oBody = { email: sEmail, redirectTo: `${location.origin}${this.login}` };
    const oResponse = await this.POST(`${AUTH_PATH}/request-password-reset`, oBody);
    if (oResponse.success) this.back('nano.login.resetSent');
    return oResponse;
  }

  /** Sets a new password with the token of the link; then sign-in */
  public async resetPassword(sPassword: string): Promise<ApiResponse> {
    const oBody = { newPassword: sPassword, token: this.token };
    const oResponse = await this.POST(`${AUTH_PATH}/reset-password`, oBody);
    if (oResponse.success) this.back('nano.login.passwordChanged');
    return oResponse;
  }

  /** Signs up with the invitation of the link; the email is the name unless the values bring one */
  public accept(oValues: LoginValues): Promise<ApiResponse> {
    return this.signUp({ name: oValues.email, ...oValues, invitation: this.invitation });
  }

  /** Changes the password of the initial admin and asks a link to confirm its real email, to `login` of this origin */
  public async setup({ email, password }: LoginValues): Promise<ApiResponse> {
    const oBody = { email, password, redirectTo: `${location.origin}${this.login}` };
    const oResponse = await this.POST(`${AUTH_PATH}/setup`, oBody);
    if (oResponse.success) this.notify('nano.login.confirmationSent', 'success');
    return oResponse;
  }

  /** Confirms the email of the initial admin with the token of the link; then home */
  public async confirmEmail(): Promise<ApiResponse> {
    const oResponse = await this.POST(`${AUTH_PATH}/setup/confirm`, { token: this.confirm });
    if (oResponse.success) this.router.push(this.home);
    return oResponse;
  }

  /** Sends the values as its mode asks; a sign-up takes the email as the name unless they bring one */
  public send(oValues: LoginValues): Promise<ApiResponse> {
    const oSends: NanoObject<() => Promise<ApiResponse>> = {
      signIn: () => this.signIn(oValues),
      signUp: () => this.signUp({ name: oValues.email, ...oValues }),
      forgot: () => this.requestReset(oValues.email),
      reset: () => this.resetPassword(oValues.password),
      accept: () => this.accept(oValues),
      setup: () => this.setup(oValues),
      confirm: () => this.confirmEmail(),
    };
    return oSends[this.mode()]();
  }

  /** Shows a success of a key and goes back to sign-in */
  private back(sMessage: string): void {
    this.notify(sMessage, 'success');
    this.show('signIn');
  }

  /** Adds a message of a key to the messages of the api store */
  private notify(sMessage: string, sType: MessageType): void {
    const oMessage: ApiMessage = {
      success: sType === 'success',
      message: sMessage,
      type: sType,
      timestamp: Date.now(),
    };
    this.api.set('/message/list', [...(this.api.get('/message/list') ?? []), oMessage]);
  }
}
