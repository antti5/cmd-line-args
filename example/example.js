import cmdLineArgs from '../src/cmdLineArgs.ts';

const args = cmdLineArgs(
   'grep',
   'Search for patterns in input',
   [
      { name: 'pattern', positional: true, mandatory: true, description: 'Regular expression' },
      { name: 'file', positional: true, multiple: true, description: 'One or more filenames' },
      { name: 'invert', alias: 'v', type: Boolean, description: 'Print non-matching lines' },
      { name: 'before', alias: 'B', type: Number, description: 'Print lines before context' },
      { name: 'after', alias: 'A', type: Number, description: 'Print lines after context' }
   ]
);

console.log(args);