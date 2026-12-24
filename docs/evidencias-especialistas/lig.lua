local t=dofile("pob/TreeData/1_0/tree.lua")
for id,x in pairs(t.nodes) do for _,c in pairs(x.connections or {}) do local a,b=tonumber(id),c.id if a and b then if a>b then a,b=b,a end
 local y=t.nodes[c.id] or {} print(a.."|"..b.."|"..tostring(x.ascendancyName or "").."|"..tostring(x.name).."|"..tostring(y.name)) end end end
