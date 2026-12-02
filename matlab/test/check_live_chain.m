% Build the preview, then inspect the live graph in a local browser.
here = fileparts(mfilename('fullpath'));
run(fullfile(here, 'check_preview.m'));
cd(here);
assert(system('node check_live_chain.cjs', '-echo') == 0, 'Live chain check failed');
