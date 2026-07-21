import util from 'util';
import commandLineArgs from 'command-line-args';
import commandLineUsage from 'command-line-usage';
import _ from 'lodash';

const HELP_ARG = {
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

const cmdLineArgs = (name, description, optionDefinitions, { noHelp = false } = {}) => {

   /* Validate option definitions for added syntax */

   if (optionDefinitions.some(arg => arg.defaultOption) && optionDefinitions.some(arg => arg.positional))
      throw new Error('Option definitions cannot contain both "defaultOption" and "positional"');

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

   const showHelp = commandLineArgs(HELP_ARG, { partial: true })[HELP_ARG.name];

   if (noHelp ? process.argv.length < 3 : showHelp) {

      const remaining = [...optionDefinitions];
      const usageInput = [];

      if (name || description)
         usageInput.push({
            header: name,
            content: description
         });

      if (remaining.some(arg => arg.defaultOption || arg.positional))
         usageInput.push({
            header: 'Synopsis',
            content: `$ ${name} ` +
               _.remove(remaining, arg => arg.defaultOption || arg.positional)
                  .map(arg =>
                     (arg.mandatory ? '' : '[') +
                     `{underline ${arg.name}}` +
                     (arg.multiple ? '...' : '') +
                     (arg.mandatory ? '' : ']')
                  )
                  .join(' ')
         });

      if (remaining.some(arg => arg.mandatory))
         usageInput.push({
            header: 'Mandatory arguments',
            optionList: _.remove(remaining, arg => arg.mandatory)
         });

      if (remaining.length > 0 || showHelp) {
         usageInput.push({
            header: 'Optional arguments',
            optionList: remaining
         });
         if (showHelp)
            usageInput.at(-1).optionList.push(HELP_ARG);
      }

      console.log(commandLineUsage(usageInput));
      process.exit(1);
   }

   /* Parse arguments, exit if command-line-args throws an error. Positional arguments
   are combined into a single argument called POSITIONAL_ARG that has "defaultOption"
   and "multiple" set. */

   const [positionalArgs, namedArgs] = _.partition(optionDefinitions, arg => arg.positional);

   let args;
   try {
      args = commandLineArgs([
         ...(positionalArgs.length > 0 ?
            [{ name: POSITIONAL_ARG, defaultOption: true, multiple: true }] :
            []
         ),
         ...namedArgs
      ]);
   } catch (error) {
      console.warn(error.message);
      process.exit(1);
   }

   for (let i = 0; i < positionalArgs.length; i++)
      if (positionalArgs[i].multiple)
         args[positionalArgs[i].name] = args[POSITIONAL_ARG]?.slice(i)
            .map(arg => positionalArgs[i].type?.(arg) ?? arg);
      else if (args[POSITIONAL_ARG]?.[i])
         args[positionalArgs[i].name] =
            positionalArgs[i].type?.(args[POSITIONAL_ARG][i]) ??
            args[POSITIONAL_ARG][i];

   delete args[POSITIONAL_ARG];

   /* Check that mandatory arguments were given. If not, print an error and exit. */

   const fail = (...args) => {
      console.warn(...args);
      if (!noHelp)
         console.warn(`\nRun "${name} --help" for usage help`);
      process.exit(1);
   };

   for (const { name, mandatory, multiple } of positionalArgs)
      if (mandatory && (multiple ? args[name].length === 0 : name in args === false))
         fail('Missing positional argument:', util.styleText(['underline'], name));

   for (const { name, alias, type, mandatory, defaultOption } of namedArgs)
      if (mandatory && name in args === false)
         if (defaultOption)
            fail('Missing mandatory argument:', util.styleText(['underline'], name));
         else
            fail(
               'Missing mandatory argument:',
               (alias ? `${util.styleText(['bold'], '-' + alias)}, ` : ''),
               util.styleText(['bold'], '--' + name),
               type === Boolean ? '' : util.styleText(['underline'], type?.name.toLowerCase() ?? 'string')
            );

   /* Finally, check that no NaNs are returned */

   for (const { name, multiple } of optionDefinitions)
      if (multiple ? args[name]?.some(arg => Number.isNaN(arg)) : Number.isNaN(args[name]))
         fail('Invalid numeric argument:', util.styleText(['underline'], name));

   return args;
};


export default cmdLineArgs;