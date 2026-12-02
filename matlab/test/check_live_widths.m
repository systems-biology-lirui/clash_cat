% Build and test the map, then check the preview served by the local dashboard.
here = fileparts(mfilename('fullpath'));
run(fullfile(here, 'check_preview.m'));
page = webread('http://127.0.0.1:5174/?live');
assert(contains(page, 'Width by traffic rank'), 'The dashboard is serving an older preview.');
