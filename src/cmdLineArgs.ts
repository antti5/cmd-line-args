import util from 'util';
import commandLineArgs from 'command-line-args';
import commandLineUsage from 'command-line-usage';
import _ from 'lodash';
import type { OptionDefinition } from './types.js';

const HELP_ARG: OptionDefinition = {
   name: 'help',
   alias: 'h',
   type: Boolean,
   description: 'Show this help'
};

const POSITIONAL_ARG = '__POS_ARG__';


/* Use "command-line-args" and "command-line-usage" packages to parse command line
arguments and show usage help. On success the argument object is returned, on failure
the process terminates with exit value 1.

"name" is the name of the program, shown in usage help.

"description" is the description of the program, shown in usage help.

"optionDefinitions" is the argument definition object as supported by "command-line-args".

Note: In optionDefinitions, one or more arguments can be marked "positional: true".
The last positional argument can have "multiple: true".

Note: In optionDefinitions, arguments can be marked "mandatory: true", in which case
the process exits if the argument is not given. */

const cmdLineArgs = (
   name: string,
   description: string,
   optionDefinitions: OptionDefinition[],
   { noHelp = false } = {}
) => {

   /* Validate option definitions for added syntax */

   if (optionDefinitions.some(arg => arg.defaultOption))
      throw new Error('"defaultOption" is not supported; use "positional" instead');

   if (optionDefinitions.filter(arg => arg.positional).slice(0, -1).some(arg => arg.multiple))
      throw new Error('Only last "positional" argument can have "multiple"');

   if (
      optionDefinitions.some(arg => arg.positional && arg.mandatory) &&
      optionDefinitions
         .slice(0, optionDefinitions.findIndex(arg => arg.positional && arg.mandatory))
         .some(arg => arg.positional && !arg.mandatory)
   )
      throw new Error('Optional "positional" arguments cannot appear before mandatory ones');


   /* Show usage help if no arguments are given or if "--help" or "-h" is given,
   or if noHelp = true and if no command-line arguments are given. */

   const showHelp = HELP_ARG.name in commandLineArgs([HELP_ARG], { partial: true });

   if (noHelp ? process.argv.length < 3 : showHelp) {

      const remaining = [...optionDefinitions];
      const usageInput = [];

      if (name || description)
         usageInput.push({
            header: name,
            content: description
         });

      if (remaining.some(arg => arg.positional)) {
         usageInput.push({
            header: 'Synopsis',
            content: `$ ${name} ` +
               remaining.filter(arg => arg.positional)
                  .map(arg =>
                     (arg.mandatory ? '' : '[') +
                     `{underline ${arg.name}}` +
                     (arg.multiple ? '...' : '') +
                     (arg.mandatory ? '' : ']')
                  )
                  .join(' ')
         });
         usageInput.push({
            header: 'Positional arguments',
            content: _.remove(remaining, arg => arg.positional).map(({ name, description }) => ({ name: `{underline ${name}}`, summary: description }))
         });
      }

      if (remaining.some(arg => arg.mandatory))
         usageInput.push({
            header: 'Mandatory arguments',
            optionList: _.remove(remaining, arg => arg.mandatory)
         });

      if (remaining.length > 0 || showHelp) {
         if (showHelp)
            remaining.push(HELP_ARG);
         usageInput.push({
            header: 'Optional arguments',
            optionList: remaining
         });
      }

      console.log(commandLineUsage(usageInput));
      process.exit(1);
   }

   /* Parse arguments, exit if command-line-args throws an error. Positional arguments
   are combined into a single argument called POSITIONAL_ARG that has "defaultOption"
   and "multiple" set. */

   const [positionalArgs, namedArgs] = _.partition(optionDefinitions, arg => arg.positional);

   let parsed;
   try {
      parsed = commandLineArgs([
         ...(positionalArgs.length > 0 ?
            [{ name: POSITIONAL_ARG, defaultOption: true, multiple: true }] :
            []
         ),
         ...namedArgs
      ]);
   } catch (error) {
      if (error instanceof Error)
         console.warn(error.message);
      process.exit(1);
   }

   /* If positional arguments were parsed, map the parsed array back to separate arguments */

   if (POSITIONAL_ARG in parsed) {
      const parsedPositional = parsed[POSITIONAL_ARG] as Array<unknown>;
      for (let i = 0; i < positionalArgs.length; i++) {
         const name = positionalArgs[i].name;

         // Positional argument with possibly multiple values
         if (positionalArgs[i].multiple)
            parsed[name] = parsedPositional?.slice(i)
               .map(arg => positionalArgs[i].type?.(arg as string) as unknown ?? arg);

         // Single positional argument
         else if (parsedPositional?.[i])
            parsed[name] =
               positionalArgs[i].type?.(parsedPositional[i] as string) as unknown ??
               parsedPositional[i];
      }

      delete parsed[POSITIONAL_ARG];
   }

   /* Check that mandatory arguments were given. If not, print an error and exit. */

   const fail = (...args: unknown[]) => {
      console.warn(...args);
      if (!noHelp)
         console.warn(`\nRun "${name} --help" for usage help`);
      process.exit(1);
   };

   for (const { name, multiple } of positionalArgs.filter(arg => arg.mandatory))
      if (multiple ?
         (parsed[name] as Array<unknown>).length === 0 :
         name in parsed === false
      )
         fail('Missing positional argument:', util.styleText(['underline'], name));

   for (const { name, alias, type } of namedArgs.filter(arg => arg.mandatory))
      if (name in parsed === false)
         fail(
            'Missing mandatory argument:',
            (alias ? `${util.styleText(['bold'], '-' + alias)}, ` : ''),
            util.styleText(['bold'], '--' + name),
            type === Boolean ? '' : util.styleText(['underline'], type?.name.toLowerCase() ?? 'string')
         );

   /* Finally, check that no NaNs are returned */

   for (const { name, multiple } of optionDefinitions)
      if (multiple ?
         (parsed[name] as Array<unknown>)?.some(arg => Number.isNaN(arg)) :
         Number.isNaN(parsed[name])
      )
         fail('Invalid numeric argument:', util.styleText(['underline'], name));

   return parsed;
};


export default cmdLineArgs;