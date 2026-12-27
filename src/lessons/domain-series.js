const domainTask = k => ['domain', k];
const initialDomain = [-4,4,-1,1].map(domainTask);
const domainSeries = {set:initialDomain, solved:new Set()};
