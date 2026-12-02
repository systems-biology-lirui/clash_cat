% Validate the app and rebuild its offline preview from the repository root.
root = fileparts(fileparts(fileparts(mfilename('fullpath'))));
cd(root);
steps = {'npm.cmd test', 'npm.cmd run build', 'npm.cmd run preview:html'};
for i = 1:numel(steps)
    status = system(steps{i}, '-echo');
    assert(status == 0, 'Failed: %s', steps{i});
end
