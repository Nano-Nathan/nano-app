import AppController from '../utils/AppController';
import { FIELD_TYPES } from '../const';
import validate from './validate';
import type { FormField } from '../types/field';

/** A field of a form: its value and error at `/form/<form>` of `app` */
export default class FieldController extends AppController {
  /** Path of the state of its form, from the props when it mounts */
  protected root = `/form/${this.props.form}`;

  /** The value kept, through the field's format when it has one */
  public value(): any {
    const oField = this.field();
    const oValue = this.get(this.key('values'));
    return oField.format ? oField.format(oValue) : oValue;
  }

  /** The text of its label, a key of the texts; none without a label */
  public label(): string | undefined {
    const { label } = this.field();
    return label && this.text(label);
  }

  /** The text of its placeholder: its own key, else the one of its type, or of text when its type has none */
  public placeholder(): string {
    const { placeholder, type = 'text' } = this.field();
    const sType = FIELD_TYPES[type]?.placeholder ? type : 'text';
    return this.text(placeholder ?? `nano.form.placeholder.${sType}`);
  }

  /** The text of the message of the first rule the value kept breaks, a key of the texts */
  public error(): string | undefined {
    // The message of its validation is a key of the texts
    const sError: string | undefined = this.get(this.key('errors'));
    return sError && this.text(sError);
  }

  /** Keeps the value and the message of the first rule it breaks */
  public change(oInput: unknown): void {
    const oValue = this.parse(oInput);
    this.set(this.key('values'), oValue);
    this.set(this.key('errors'), this.validate(oValue));
  }

  /** Its own parse; else no value for `''` or `null`, the parse of its type */
  protected parse(oInput: unknown): unknown {
    const oField = this.field();
    if (oField.parse) return oField.parse(oInput);
    if (oInput === '' || oInput === null) return undefined;
    const fnParse = FIELD_TYPES[oField.type ?? 'text']?.parse;
    return fnParse ? fnParse(oInput, oField) : oInput;
  }

  /** The message of the first rule of its validation the value breaks */
  protected validate(oValue: unknown): string | undefined {
    return validate(this.field(), oValue);
  }

  /** Its config, from the props */
  protected field(): FormField {
    return this.props.field;
  }

  /** Key of its value or its error in the state of its form */
  private key(sKind: 'values' | 'errors'): string {
    return `/${sKind}/${this.field().name}`;
  }
}
