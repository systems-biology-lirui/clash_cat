% Build the app and walk through the local tutorial without an internet connection.
here = fileparts(mfilename('fullpath'));
run(fullfile(here,'check_preview.m'));
cd(here);
assert(system('node check_welcome.cjs','-echo') == 0);
