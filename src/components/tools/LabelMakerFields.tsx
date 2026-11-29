// Form parts shared by the label maker and its print settings, so both use
// the same "lm-" ids and sources.
import { SOURCES } from '../../lib/label-maker/sources'
import { createFormParts } from './common/FormParts'
import { createSourceLinks } from './common/SourceLinks'
import { createTextField } from './common/TextField'

export type { Option } from './common/FormParts'

export const { fid, Question, Radios, Checkbox } = createFormParts('lm')

export const TextField = createTextField(fid)

export const SourceLinks = createSourceLinks(SOURCES)
