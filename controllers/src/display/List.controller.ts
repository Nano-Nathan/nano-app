import ColumnsController from './Columns.controller';
import { FIELD_TYPES } from '../const';
import type { ApiResponse, Direction, QueryParams } from '@nano-app/core/types/api';
import type { NanoObject } from '@nano-app/core/types/objects';
import type { FormField } from '../types/field';
import type { ScrollBox } from '../types/table';

/** The rows of a backend path, read when its view mounts, sorted and filtered as its state says */
export default class ListController extends ColumnsController {
  /** Path of its state, from the path it reads (`/list/users`) */
  protected root = `/list${this.props.path}`;
  /** Rows a page asks for; a page with fewer is the last */
  protected limit = 50;

  /** The rows of every page read, with its filters and its sort */
  public rows(): NanoObject[] {
    return this.pages().flatMap(iPage => this.page(iPage) ?? []);
  }

  /** Whether its first page of the current query, or its columns, has not answered yet; a write does not count */
  public isLoading(): boolean {
    return !this.page(0) || super.isLoading();
  }

  /** Whether its last page came full, so there may be more rows */
  public hasMore(): boolean {
    return this.page(this.pages().length - 1)?.length === this.limit;
  }

  /** Reads the next page, unless the last came short or a request is out */
  public more(): Promise<ApiResponse> | undefined {
    if (!this.hasMore() || this.isBusy()) return undefined;
    const iPage = this.pages().length;
    this.set('/pages', iPage + 1);
    return this.QUERY(this.props.path, this.query(iPage));
  }

  /** Reads more rows when what is left to scroll is less than what shows */
  public scroll({ scrollTop, scrollHeight, clientHeight }: ScrollBox): void {
    if (scrollHeight - scrollTop - clientHeight < clientHeight) this.more();
  }

  /** Reads again every page read, with its filters and its sort, and the options of its columns */
  public refresh(): Promise<ApiResponse[]> {
    const aOptions = this.options(this.paths(this.props.columns ?? []));
    return Promise.all([...this.reads(), ...aOptions]);
  }

  /** Whether it has read its rows and there are none */
  public isEmpty(): boolean {
    return !this.isLoading() && !this.rows().length;
  }

  /** Sorts the rows by a field, or stops when it is already sorted that way; then reads them */
  public sort(sField: string, sDirection: Direction): Promise<ApiResponse[]> {
    const isSorted = this.sorted(sField) === sDirection;
    this.set('/sort', isSorted ? undefined : { field: sField, direction: sDirection });
    return this.restart();
  }

  /** The direction of the sort of a field; none when the rows are not sorted by it */
  public sorted(sField: string): Direction | undefined {
    const oSort = this.get('/sort');
    return oSort?.field === sField ? oSort.direction : undefined;
  }

  /** Filters the rows by a field's value, or stops filtering them by it without one; then reads them */
  public filter(sField: string, oValue: unknown): Promise<ApiResponse[]> {
    this.set(`/filters/${sField}`, oValue);
    return this.restart();
  }

  /** The value a field filters the rows by; none without its filter */
  public filtered(sField: string): unknown {
    return this.get(`/filters/${sField}`);
  }

  /** The fields that filter the rows */
  public filters(): FormField[] {
    return this.fields().filter(({ name }) => this.filtered(name) !== undefined);
  }

  /** Reads again every page read, with its filters and its sort */
  protected read(): Promise<ApiResponse[]> {
    return Promise.all(this.reads());
  }

  /** Goes back to its first page and reads it */
  private restart(): Promise<ApiResponse[]> {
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

  /** crud's query of a page, with its filters and its sort */
  protected query(iPage: number): QueryParams {
    const oSort = this.get('/sort');
    const aWhere = this.filters().map(({ name, type = 'text' }) => [
      name,
      (FIELD_TYPES[type] ?? FIELD_TYPES.text).where(this.filtered(name)),
    ]);
    return {
      ...(aWhere.length > 0 && { where: Object.fromEntries(aWhere) }),
      orderBy: oSort && { [oSort.field]: oSort.direction },
      limit: this.limit,
      offset: iPage * this.limit,
    };
  }
}
