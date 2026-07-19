import util from 'util';
import commandLineArgs from 'command-line-args';
import commandLineUsage from 'command-line-usage';


const HELP_ARG = {
   name: 'help',
   alias: 'h',
   type: Boolean,
   description: 'Show this help'
};


const POSITIONAL_ARG = '__POS_ARG__';


/* Like Array.filter(), but also remove the matching elements from the source array */

const arrayFilterRemove = (a, f) => {
   const matches = [];
   let i = 0;
   while (i < a.length)
      if (f(a[i]))
         matches.push(...a.splice(i, 1));
      else
         i++;
   return matches;
};

/* Partition an array to matching and non-matching elements */

const arrayPartition = (a, f) => {
   const rest = [...a];
   const matches = arrayFilterRemove(rest, f);
   return [matches, rest];
};


/* Use "command-line-args" and "command-line-usage" packages to parse command line
arguments and show usage help. On success the argument object is returned, on failure
the process terminates with exit value 1.

"name" is the name of the program, shown in usage help.

"description" is the description of the program, shown in usage help.

"optionDefinitions" is the argument definition object as supported by "command-line-args".

Note: In optionDefinitions, one or more arguments can be marked "positional: true".
The last positional argument can have "multiple: true".

Note: In optionDefinitions, non-positional arguments can be marked "mandatory: true",
in which case the process exits if the argument is not given. */

const cmdLineArgs = (name, description, optionDefinitions) => {

   /* Validate option definitions for added syntax */

   if (optionDefinitions.some(arg => arg.defaultOption) && optionDefinitions.some(arg => arg.positional))
      throw new Error('Option definitions cannot contain both "defaultOption" and "positional"');

   if (optionDefinitions.filter(arg => arg.positional).slice(0, -1).some(arg => arg.multiple))
      throw new Error('Only last "positional" argument can have "multiple"');

   /* Show usage help if no arguments are given or if "--help" or "-h" is given */

   const { help: showHelp } = commandLineArgs(HELP_ARG, { partial: true });

   if (/*process.argv.length < 3 || */showHelp) {

      const remaining = [...optionDefinitions];
      const usageInput = [];

      if (name || description)
         usageInput.push({
            header: name,
            content: description
         });

      if (remaining.some(arg => arg.defaultOption))
         usageInput.push({
            header: 'Synopsis',
            content: `$ ${name} ` + arrayFilterRemove(remaining, arg => arg.defaultOption).map(arg => `{underline ${arg.name}${arg.multiple ? '...' : ''}}`).join(' ')
         });

      if (remaining.some(arg => arg.positional))
         usageInput.push({
            header: 'Synopsis',
            content: `$ ${name} ` + arrayFilterRemove(remaining, arg => arg.positional).map(arg => `{underline ${arg.name}${arg.multiple ? '...' : ''}}`).join(' ')
         });

      if (remaining.some(arg => arg.mandatory))
         usageInput.push({
            header: 'Mandatory arguments',
            optionList: arrayFilterRemove(remaining, arg => arg.mandatory)
         });

      usageInput.push({
         header: 'Optional arguments',
         optionList: [
            ...remaining,
            HELP_ARG
         ]
      });

      console.log(commandLineUsage(usageInput));
      process.exit(1);
   }

   /* Parse arguments, exit if command-line-args throws an error */

   const [positionalArgs, namedArgs] = arrayPartition(optionDefinitions, arg => arg.positional);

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
      args[positionalArgs[i].name] =
         positionalArgs[i].multiple ?
            args[POSITIONAL_ARG]?.slice(i) :
            args[POSITIONAL_ARG]?.[i];
   delete args[POSITIONAL_ARG];


   const fail = (...args) => {
      console.warn(...args);
      console.warn(`\nRun "${name} --help" for usage help`);
      process.exit(1);
   };

   /* If a non-multiple positional argument is missing a value, show error and exit */

   for (const { name, multiple } of positionalArgs)
      if (!multiple && !args[name])
         fail('Missing positional argument:', util.styleText(['underline'], name));

   /* If a mandatory named argument is missing a value, show error and exit */

   const missingMandatory = namedArgs.filter(arg => arg.mandatory && arg.name in args === false);
   if (missingMandatory.length > 0) {
      for (const arg of missingMandatory)
         console.warn(
            'Missing mandatory argument:',
            (arg.alias ? `${util.styleText(['bold'], '-' + arg.alias)}, ` : '') + util.styleText(['bold'], `--${arg.name}`),
            util.styleText(['underline'], arg.type?.name.toLowerCase() ?? 'string')
         );
      process.exit(1);
   }

   return args;
};


export default cmdLineArgs;