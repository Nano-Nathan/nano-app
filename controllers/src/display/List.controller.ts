import FiltersController from './Filters.controller';
import { FIELDS_QUERY } from './const';
import type { ApiResponse, QueryParams } from '@nano-app/core/types/api';
import type { NanoObject } from '@nano-app/core/types/objects';
import type { ScrollBox } from '../types/table';

/** The rows of a backend path, read when its view mounts, sorted and filtered as its state says */
export default class ListController extends FiltersController {
  /** Path of its state, from the path it reads (`/list/users`) */
  protected root = `/list${this.props.path}`;
  /** Rows a page asks for; a page with fewer is the last */
  protected limit = 50;

  /** The rows of every page read, with its filters and its sort; none while it shows an error */
  public rows(): NanoObject[] {
    if (this.error()) return [];
    return this.pages().flatMap(iPage => this.page(iPage) ?? []);
  }

  /** Whether its first page of the current query, or its columns, has not answered yet; a write does not count */
  public isLoading(): boolean {
    return !this.error() && (!this.page(0) || super.isLoading());
  }

  /** The key of the text of why it has nothing to show: its rows or its columns were denied (403) or could not be read; what it had read stays over a failure, not over a 403 */
  public error(): string | undefined {
    const aFailed = [this.query(0), FIELDS_QUERY]
      .map(oQuery => this.api.get(this.props.path, oQuery))
      .filter(oResponse => oResponse && !oResponse.success);
    if (aFailed.some(({ status }) => status === 403)) return 'nano.table.forbidden';
    const isRead = this.page(0) && this.fields().length > 0;
    return aFailed.length > 0 && !isRead ? 'nano.table.error' : undefined;
  }

  /** Whether its last page came full, so there may be more rows */
  public hasMore(): boolean {
    return this.page(this.pages().length - 1)?.length === this.limit;
  }

  /** Reads the next page, unless the last came short or a request is out; a page that fails is asked again */
  public async more(): Promise<ApiResponse | undefined> {
    if (!this.hasMore() || this.isBusy()) return undefined;
    const iPage = this.pages().length;
    this.set('/pages', iPage + 1);
    const oResponse = await this.QUERY(this.props.path, this.query(iPage));
    // Back to the pages it had, unless they started again meanwhile
    if (!oResponse.success && this.pages().length > iPage) this.set('/pages', iPage);
    return oResponse;
  }

  /** Reads more rows when what is left to scroll is less than what shows */
  public scroll({ scrollTop, scrollHeight, clientHeight }: ScrollBox): void {
    if (scrollHeight - scrollTop - clientHeight < clientHeight) this.more();
  }

  /** Reads again every page read, with its filters and its sort, and the options of its columns; its model's fields too when their read failed */
  public refresh(): Promise<ApiResponse[]> {
    const { path, columns = [] } = this.props;
    const isRead = this.api.get(path, FIELDS_QUERY)?.success;
    const aFields = isRead ? [] : [this.QUERY(path, FIELDS_QUERY)];
    return Promise.all([...this.reads(), ...aFields, ...this.options(this.paths(columns))]);
  }

  /** Whether it has read its rows and there are none */
  public isEmpty(): boolean {
    return !this.error() && !this.isLoading() && !this.rows().length;
  }

  /** Reads again every page read, with its filters and its sort */
  protected read(): Promise<ApiResponse[]> {
    return Promise.all(this.reads());
  }

  /** Goes back to its first page and reads it */
  protected restart(): Promise<ApiResponse[]> {
    this.set('/pages', 1);
    return this.read();
  }

  /** Its first page beside the requests of its columns, when its view mounts */
  protected requests(): Promise<ApiResponse>[] {
    return [...this.reads(), ...super.requests()];
  }

  /** The request of each page read */
  private reads(): Promise<ApiResponse>[] {
    return this.pages().map(iPage => this.QUERY(this.props.path, this.query(iPage)));
  }

  /** The number of each page read, the first one at least */
  private pages(): number[] {
    return Array.from({ length: this.get('/pages') ?? 1 }, (_oValue, iPage) => iPage);
  }

  /** The rows of a page; none until it answers */
  private page(iPage: number): NanoObject[] | undefined {
    return this.api.get(this.props.path, this.query(iPage))?.result?.values;
  }

  /** crud's query of a page, with its filters, its sort and the related items its columns show */
  protected query(iPage: number): QueryParams {
    const oPage = { limit: this.limit, offset: iPage * this.limit };
    return { ...this.conditions(), ...this.relations(), ...oPage };
  }
}
