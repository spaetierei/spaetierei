import { strToU8, zipSync } from 'fflate';

import type { Part } from './mesh';

const xml = '<?xml version="1.0" encoding="UTF-8"?>';
const types = `${xml}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/>
  <Default Extension="config" ContentType="application/xml"/>`;
const relationships = `${xml}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/>
</Relationships>`;

function mesh(part: Part) {
  const vertices = part.vertices.map(([x, y, z]) => `<vertex x="${x}" y="${y}" z="${z}"/>`);
  const faces = part.triangles.map(([a, b, c]) => `<triangle v1="${a}" v2="${b}" v3="${c}"/>`);
  return `<mesh><vertices>${vertices.join('')}</vertices><triangles>${faces.join('')}</triangles></mesh>`;
}

export function threeMF(parts: Part[], { orcaQuality = false, arcFitting = false } = {}) {
  // Arc fitting is a print-wide setting. Orca's GUI reads the selected keys
  // from published metadata, while the CLI reads project_settings.config.
  const arcs = orcaQuality && arcFitting;
  const arcMetadata = arcs
    ? `<metadata name="orca_published">1</metadata>
       <metadata name="orca_published_keys">["enable_arc_fitting"]</metadata>
       <metadata name="orca_published_config">enable_arc_fitting = enabled</metadata>`
    : '';
  // A single build item preserves registration, including the floating face inlays.
  const colors = [...new Set(parts.map((part) => part.color))];
  const components = parts.map((part, i) => ({
    id: i + 2,
    part,
    material: colors.indexOf(part.color),
  }));
  const assembly = parts.length + 2;
  const model = `${xml}<model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02">
    <metadata name="Title">poel</metadata>
    <metadata name="Application">spaetierei</metadata>
    <metadata name="Description">Inspired by @frog.ur in Friedrichshain, Berlin.</metadata>
    ${arcMetadata}
    <resources>
      <basematerials id="1">${colors.map((c) => `<base name="#${c}" displaycolor="#${c}"/>`).join('')}</basematerials>
      ${components
        .map(
          ({ id, part, material }) =>
            `<object id="${id}" type="model" name="${part.name}" pid="1" pindex="${material}">${mesh(part)}</object>`,
        )
        .join('')}
      <object id="${assembly}" type="model" name="poel"><components>
        ${components.map(({ id }) => `<component objectid="${id}"/>`).join('')}
      </components></object>
    </resources>
    <build><item objectid="${assembly}"/></build>
  </model>`;

  // Keep the process overrides on this object. Filament IDs are per part and start at 1.
  const quality = orcaQuality
    ? `<metadata key="wall_generator" value="arachne"/>
       <metadata key="seam_slope_type" value="external"/>
       <metadata key="seam_gap" value="0"/>`
    : '';
  const settings = `${xml}<config><object id="${assembly}">
    <metadata key="name" value="poel"/>
    ${quality}
    ${components
      .map(
        ({ id, part, material }) =>
          `<part id="${id}" subtype="normal_part">
        <metadata key="name" value="${part.name} #${part.color}"/>
        <metadata key="extruder" value="${material + 1}"/>
      </part>`,
      )
      .join('')}
  </object></config>`;
  const projectPath = 'Metadata/project_settings.config';
  const projectType = arcs
    ? `<Override PartName="/${projectPath}" ContentType="application/json"/>`
    : '';
  return zipSync({
    '[Content_Types].xml': strToU8(types + projectType + '</Types>'),
    '_rels/.rels': strToU8(relationships),
    '3D/3dmodel.model': strToU8(model),
    'Metadata/model_settings.config': strToU8(settings),
    ...(arcs ? { [projectPath]: strToU8(JSON.stringify({ enable_arc_fitting: '1' })) } : {}),
  });
}
