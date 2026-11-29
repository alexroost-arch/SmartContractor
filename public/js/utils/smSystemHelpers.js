export function parseDeviceLabel(fullName) {
  const text = String(fullName || '').trim();
  const match = text.match(/^(.+?)\s*\(([^)]+)\)\s*$/);
  if (!match) {
    return { name: text || '–', quantity: null };
  }
  return { name: match[1].trim(), quantity: match[2].trim() };
}

export function getParam(device, matcher) {
  const params = device?.parameters || [];
  const needle = String(matcher).toLowerCase();
  return params.find((p) => String(p.name || '').toLowerCase().includes(needle)) || null;
}

export function deviceSubgroup(device) {
  return device?.subgroup || device?.subtypes?.[0]?.name || null;
}

export function deviceFieldRows(device) {
  const parsed = parseDeviceLabel(device?.name);
  const rows = [];

  const nameParam = getParam(device, 'nimetus');
  const modelParam = getParam(device, 'mudel');
  const locationParam = getParam(device, 'asukoht');
  const quantityParam = getParam(device, 'kogus');
  const installParam = getParam(device, 'paigald');
  const warrantyParam = getParam(device, 'garantii');
  const noteParam = getParam(device, 'märkus');

  rows.push({
    key: 'name',
    label: 'Seadme nimetus',
    value: nameParam?.value || parsed.name
  });

  const subgroup = deviceSubgroup(device);
  if (subgroup) {
    rows.push({ key: 'subgroup', label: 'Alamüsteem', value: subgroup });
  }

  if (modelParam?.value) {
    rows.push({ key: 'model', label: 'Seadme mudel', value: modelParam.value });
  }

  const quantity = quantityParam?.value || parsed.quantity;
  if (quantity) {
    rows.push({ key: 'quantity', label: 'Seade kogus', value: quantity });
  }

  if (locationParam?.value) {
    rows.push({ key: 'location', label: 'Seadme asukoht', value: locationParam.value });
  }

  if (installParam?.value) {
    rows.push({ key: 'install', label: 'Paigaldamise kuupäev', value: installParam.value });
  }

  if (warrantyParam?.value) {
    rows.push({ key: 'warranty', label: 'Garantii kuupäev', value: warrantyParam.value });
  }

  if (noteParam?.value) {
    rows.push({ key: 'note', label: 'Märkus', value: noteParam.value });
  }

  const known = new Set([
    'seadme nimetus', 'seadme mudel', 'seadme asukoht',
    'paigaldamise kuupäev', 'garantii kuupäev', 'seade kogus', 'märkus'
  ]);

  for (const param of device?.parameters || []) {
    const label = String(param.name || '').toLowerCase();
    if (known.has(label)) continue;
    if (!param.value) continue;
    rows.push({
      key: `param-${param.id}`,
      label: param.name,
      value: param.value
    });
  }

  const extraSubtypes = (device?.subtypes || []).slice(deviceSubgroup(device) ? 1 : 0);
  if (extraSubtypes.length) {
    rows.push({
      key: 'subtypes',
      label: 'Alamtüübid',
      value: extraSubtypes.map((s) => s.name).join(', ')
    });
  }

  return rows;
}

export function groupSystemDevices(system) {
  const ungrouped = [];
  const groupMap = new Map();

  for (const device of system?.deviceTypes || []) {
    const subgroup = deviceSubgroup(device);
    if (!subgroup) {
      ungrouped.push(device);
      continue;
    }
    if (!groupMap.has(subgroup)) groupMap.set(subgroup, []);
    groupMap.get(subgroup).push(device);
  }

  return {
    ungrouped,
    groups: [...groupMap.entries()].map(([name, devices]) => ({ name, devices }))
  };
}

export function deviceSummary(device) {
  const parsed = parseDeviceLabel(device?.name);
  const quantity = getParam(device, 'kogus')?.value || parsed.quantity;
  const model = getParam(device, 'mudel')?.value;
  const bits = [parsed.name];
  if (quantity) bits.push(`(${quantity})`);
  if (model) bits.push(`— ${model}`);
  return bits.join(' ');
}

export function groupContractServices(services) {
  const subgroupMap = new Map();

  for (const service of services || []) {
    const subgroupName = service.subtype || 'Üldine';
    if (!subgroupMap.has(subgroupName)) {
      subgroupMap.set(subgroupName, new Map());
    }

    const deviceMap = subgroupMap.get(subgroupName);
    const deviceKey = `${service.deviceType || 'Seade'}::${service.buildingName || ''}`;

    if (!deviceMap.has(deviceKey)) {
      deviceMap.set(deviceKey, {
        deviceType: service.deviceType || 'Seade',
        buildingName: service.buildingName || null,
        activities: []
      });
    }

    deviceMap.get(deviceKey).activities.push({
      ...service,
      cost: Number(service.cost || 0)
    });
  }

  return [...subgroupMap.entries()].map(([name, deviceMap]) => {
    const devices = [...deviceMap.values()].map((device) => ({
      ...device,
      totalCost: device.activities.reduce((sum, activity) => sum + Number(activity.cost || 0), 0)
    }));
    return {
      name,
      devices,
      activityCount: devices.reduce((sum, device) => sum + device.activities.length, 0),
      totalCost: devices.reduce((sum, device) => sum + device.totalCost, 0)
    };
  });
}
