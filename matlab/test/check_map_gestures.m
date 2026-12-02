% Build the local app and exercise its map interactions with synthetic data.
here = fileparts(mfilename('fullpath'));
run(fullfile(here,'check_preview.m'));
cd(here);
assert(system('node check_map_gestures.cjs','-echo') == 0);
