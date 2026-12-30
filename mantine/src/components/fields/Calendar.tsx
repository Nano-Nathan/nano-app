'use client';

import { DatePickerInput } from '@mantine/dates';
import dayjs from 'dayjs';
import localizedFormat from 'dayjs/plugin/localizedFormat';
import { createView } from '@nano-app/frontend';
import { FieldController } from '@nano-app/controllers';

// The short format of each language (`L`)
dayjs.extend(localizedFormat);

/** A Mantine date input that opens a calendar, with its label and its error, its date short as its language writes it (`15/12/2026`); it keeps `YYYY-MM-DD` */
export default createView(FieldController, input => (
  <DatePickerInput
    label={input.label()}
    placeholder={input.placeholder()}
    valueFormat="L"
    value={input.value() ?? null}
    error={input.error()}
    onChange={sValue => input.change(sValue)}
  />
));
