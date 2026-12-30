import ListController from './List.controller';
import { OPEN_KEY } from './const';
import type { ApiResponse } from '@nano-app/core/types/api';
import type { NanoObject } from '@nano-app/core/types/objects';
import type { FormField } from '../types/field';
import type { TableAction } from '../types/table';

/** A list whose rows open a form to create, edit and delete them */
export default class TableController extends ListController {
  /** Path of its state, from the path it reads (`/table/users`) */
  protected root = `/table${this.props.path}`;

  /** Opens over a row its form, empty for a new one, or over the form the confirmation of its deletion or of an action */
  public open(sAction: TableAction, oRow: NanoObject = {}): void {
    this.set(this.layer(sAction), sAction);
    this.set('/row', oRow);
  }

  /** Opens the form of a row when the key pressed on it is the one that opens it */
  public press(sKey: string, oRow: NanoObject): void {
    if (sKey === OPEN_KEY) this.open('edit', oRow);
  }

  /** Whether the form or the confirmation of `action` is open */
  public opened(sAction: TableAction): boolean {
    return this.get(this.layer(sAction)) === sAction;
  }

  /** The row last opened, `{}` for a new one; it stays after it closes, while its view fades out */
  public row(): NanoObject {
    return this.get('/row') ?? {};
  }

  /** The write its form does: `update` of the row opened, `create` of a new one */
  public write(): 'create' | 'update' {
    return this.row().id === undefined ? 'create' : 'update';
  }

  /** Whether the user may do the write of its form */
  public canSave(): boolean {
    return this.allowed(this.write());
  }

  /** Whether the row opened exists and the user may delete it */
  public canRemove(): boolean {
    return this.write() === 'update' && this.allowed('delete');
  }

  /** The fields of its form: its columns but those with `form: false` */
  public inputs(): FormField[] {
    return this.fields().filter(({ form }) => form !== false);
  }

  /** The values its form starts with: only those of its inputs in the row opened, so a write sends nothing else */
  public values(): NanoObject {
    const oRow = this.row();
    return Object.fromEntries(this.inputs().map(({ name }) => [name, oRow[name]]));
  }

  /** Whether a write of its form or its confirmation is out; its reads do not count */
  public isSaving(): boolean {
    return this.get('/isSaving') ?? false;
  }

  /** The actions on the row opened the user may run: each route under its path the page's access grants a `POST` (`/users/ban` → `ban`), only those in the `actions` of the row when it brings them, in their order */
  public actions(): string[] {
    const sPrefix = `${this.props.path}/`;
    const aGranted = Object.keys(this.access ?? {})
      .filter(sPath => sPath.startsWith(sPrefix) && this.can(sPath, 'create'))
      .map(sPath => sPath.slice(sPrefix.length))
      .filter(sName => !sName.includes('/'));
    const aApplicable: string[] | undefined = this.row().actions;
    return aApplicable?.filter(sName => aGranted.includes(sName)) ?? aGranted;
  }

  /** Asks to confirm an action on the row opened */
  public confirm(sAction: string): void {
    this.set('/pending', sAction);
    this.open('run', this.row());
  }

  /** The action its confirmation runs */
  public pending(): string {
    return this.get('/pending') ?? '';
  }

  /** The `url` the last action gave, to copy it */
  public link(): string {
    return this.get('/link') ?? '';
  }

  /** Closes the confirmation, back to the form under it, or the link of an action */
  public cancel(): void {
    this.set('/confirm', undefined);
  }

  /** Closes the form and the confirmation over it */
  public close(): void {
    this.set('/action', undefined);
    this.cancel();
  }

  /** Updates the row of the form, a value it had and the form emptied as `null`, or creates one; then reads the rows again */
  public async save(oValues: NanoObject): Promise<void> {
    const { path } = this.props;
    const oRow = this.row();
    const isUpdate = this.write() === 'update';
    // JSON drops `undefined`: the backend would keep the old value
    const aEmptied = Object.keys(oValues).filter(
      sName => oValues[sName] === undefined && oRow[sName] !== undefined,
    );
    const oBody = { ...oValues, ...Object.fromEntries(aEmptied.map(sName => [sName, null])) };
    await this.reload(() =>
      isUpdate ? this.PUT(`${path}/${oRow.id}`, oBody) : this.POST(path, oValues),
    );
  }

  /** Deletes the row of the confirmation, then reads the rows again */
  public async remove(): Promise<void> {
    const { path } = this.props;
    await this.reload(() => this.DELETE(`${path}/${this.row().id}`));
  }

  /** Runs the action of the confirmation on its row, a `POST` of its id, and reads the rows again; then opens the link it gave (`url`), if any */
  public async run(): Promise<void> {
    const { path } = this.props;
    const { result } = await this.reload(() =>
      this.POST(`${path}/${this.pending()}`, { id: this.row().id }),
    );
    if (!result?.url) return;
    this.set('/link', result.url);
    this.open('link', this.row());
  }

  /** Path of the state of what `action` opens: the form, or what goes over it */
  private layer(sAction: TableAction): string {
    return sAction === 'edit' ? '/action' : '/confirm';
  }

  /** Sends a write, saving while it is out; once it succeeds, closes the form and reads the rows again; gives its answer */
  private async reload(fnWrite: () => Promise<ApiResponse>): Promise<ApiResponse> {
    this.set('/isSaving', true);
    const oResponse = await fnWrite();
    this.set('/isSaving', false);
    if (!oResponse.success) return oResponse;
    this.close();
    await this.read();
    return oResponse;
  }
}
