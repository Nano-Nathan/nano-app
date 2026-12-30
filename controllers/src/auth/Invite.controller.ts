import { AUTH_PATH } from '@nano-app/core/const';
import ApiController from '../utils/ApiController';
import type { ApiResponse } from '@nano-app/core/types/api';
import type { InviteValues } from '../types/login';

/** Invites a user at the backend of the api store, and keeps the link to share */
export default class InviteController extends ApiController {
  /** Path of its state: the link of the last invitation */
  protected root = '/invite';
  /** Path of the login its link opens: the prop `login`, `/login` by default */
  protected login: string = this.props.login ?? '/login';

  /** Starts without the link of an invitation made before */
  public onMount(): void {
    this.set('/url', undefined);
  }

  /** The link of the last invitation */
  public url(): string | undefined {
    return this.get('/url');
  }

  /** Asks an invitation with a role and, optionally, an email, and keeps its link */
  public async invite(oValues: InviteValues): Promise<ApiResponse> {
    const oBody = { ...oValues, redirectTo: `${location.origin}${this.login}` };
    const oResponse = await this.POST(`${AUTH_PATH}/invite`, oBody);
    if (oResponse.success) this.set('/url', oResponse.result.url);
    return oResponse;
  }
}
