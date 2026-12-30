import { REQUEST_FAILED } from '@nano-app/core/const';
import { IS_SERVER, PROXY_PATH } from '../const';
import Store from './Store';
import type { ApiResponse, QueryParams } from '@nano-app/core/types/api';
import type { NanoObject } from '@nano-app/core/types/objects';
import type { ApiMessage } from '../types/store';

/** Backend of an `api` store through the proxy: one method per HTTP method, as its routes */
export default class ApiStore extends Store {
  /** URL of the store in the proxy: `/api/<store>` */
  private readonly sUrl: string;

  /** Store of the backend `API_<NAME>_URL`, with the initial data of its file */
  constructor(sName: string, oData?: NanoObject) {
    super(oData);
    this.sUrl = `${PROXY_PATH}/${sName}`;
  }

  /** Answer of a read, kept at its path and query */
  public get(sPath: string, oQuery?: QueryParams): any {
    return super.get(ApiStore.key(sPath, oQuery));
  }

  /** `GET <path>`, kept at its path */
  public GET(sPath: string): Promise<ApiResponse> {
    return this.send('GET', sPath);
  }

  /** `QUERY <path>` with the query as its body, kept at its path and query */
  public QUERY(sPath: string, oQuery: QueryParams): Promise<ApiResponse> {
    return this.send('QUERY', sPath, oQuery);
  }

  /** `POST <path>` */
  public POST(sPath: string, oBody: unknown): Promise<ApiResponse> {
    return this.send('POST', sPath, oBody);
  }

  /** `PUT <path>` */
  public PUT(sPath: string, oBody: unknown): Promise<ApiResponse> {
    return this.send('PUT', sPath, oBody);
  }

  /** `DELETE <path>` */
  public DELETE(sPath: string): Promise<ApiResponse> {
    return this.send('DELETE', sPath);
  }

  /** Sends a request: counted at `/requests` while it is out, its answer as an `ApiResponse`, its message in `/message/list` */
  private async send(sMethod: string, sPath: string, oBody?: unknown): Promise<ApiResponse> {
    // Asks nothing on the server
    if (IS_SERVER) return {};

    // Counts the request while it is out
    this.set('/requests', (this.get('/requests') ?? 0) + 1);

    // Reads the answer as an `ApiResponse`, with its HTTP status
    let oResponse: ApiResponse = { success: false, message: REQUEST_FAILED };
    let sText: string | undefined;
    try {
      const oRes = await fetch(`${this.sUrl}${sPath}`, {
        method: sMethod,
        body: JSON.stringify(oBody),
        headers: { 'content-type': 'application/json' },
      });
      sText = await oRes.text();
      oResponse = { ...JSON.parse(sText), status: oRes.status };
    } catch {
      // Keeps the text of an answer that is not JSON
      if (sText !== undefined) oResponse = { ...oResponse, result: sText };
    }

    // One request less once it answers
    this.set('/requests', this.get('/requests') - 1);

    // Keeps an answer with a message, and every failed one, with the time
    if (oResponse.message || !oResponse.success) {
      const sType = oResponse.success ? 'success' : 'error';
      const oMessage: ApiMessage = {
        ...oResponse,
        message: oResponse.message || REQUEST_FAILED,
        type: oResponse.type ?? sType,
        timestamp: Date.now(),
      };
      this.set('/message/list', [...(this.get('/message/list') ?? []), oMessage]);
    }

    // Keeps the answer of a read at its path and query, over what was there; a failed one, not over its result
    if (sMethod === 'GET' || sMethod === 'QUERY') {
      const sKey = ApiStore.key(sPath, oBody);
      const oLast = super.get(sKey);
      const oKept = !oResponse.success && oLast?.result && { result: oLast.result };
      this.set(sKey, { ...oLast, ...oResponse, ...oKept });
    }
    return oResponse;
  }

  /** Key of a read: its path, with its query when it asks something; an empty query is the path's, as a `GET` */
  private static key(sPath: string, oQuery?: unknown): string {
    const sQuery = JSON.stringify(oQuery ?? {});
    return sQuery === '{}' ? sPath : `${sPath}?${sQuery}`;
  }
}
