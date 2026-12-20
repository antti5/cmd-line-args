import type { OptionDefinition as OptionDefinitionUsage } from 'command-line-args';

export interface OptionDefinition extends OptionDefinitionUsage {
   positional?: boolean,
   mandatory?: boolean,
   description: string
};
