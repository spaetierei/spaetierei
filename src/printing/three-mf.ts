import { strToU8, zipSync } from 'fflate';

import { printColors } from './colors';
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

export interface ExportOptions {
  orcaQuality?: boolean;
  arcFitting?: boolean;
  stock?: string[];
}

function orcaProject(colors: string[], { orcaQuality = false, arcFitting = false }: ExportOptions) {
  const processSettings: Record<string, string> = orcaQuality
    ? {
        wall_generator: 'arachne',
        seam_slope_type: 'all',
        seam_gap: '0%',
        ...(arcFitting ? { enable_arc_fitting: 'enabled' } : {}),
      }
    : {};
  // The GUI applies published material colors separately from process keys.
  // A published slot is zero-based, whereas a part's extruder is one-based.
  const filamentColors = colors.map((color) => '#' + color);
  const materials = filamentColors.map((color, slot) => ({ slot, publish_color: true, color }));
  const published = `<metadata name="orca_published">1</metadata>
       <metadata name="orca_published_material_keys">${JSON.stringify(materials)}</metadata>
       <metadata name="orca_published_keys">${JSON.stringify(Object.keys(processSettings))}</metadata>
       <metadata name="orca_published_config">${Object.entries(processSettings)
         .map(([key, value]) => key + ' = ' + value)
         .join('\n')}</metadata>`;
  // The CLI reads the project JSON. Leave the user's printer and presets alone.
  const project = { ...processSettings, filament_colour: filamentColors };
  return { published, project };
}

export function threeMF(parts: Part[], options: ExportOptions = {}) {
  // A single build item preserves registration, including the floating face inlays.
  const colors = printColors(
    parts.map((part) => part.color),
    options.stock,
  );
  const { published, project } = orcaProject(colors, options);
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
    ${published}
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

  // Filament IDs are per part and start at 1.
  const settings = `${xml}<config><object id="${assembly}">
    <metadata key="name" value="poel"/>
    ${components
      .map(
        ({ id, part, material }) =>
          `<part id="${id}" subtype="normal_part">
        <metadata key="name" value="${part.name} #${part.color}"/>
        <metadata key="extruder" value="${material + 1}"/>${
          options.orcaQuality === true && part.walls
            ? `
        <metadata key="wall_loops" value="${part.walls.loops}"/>
        <metadata key="outer_wall_line_width" value="${part.walls.width}"/>
        <metadata key="inner_wall_line_width" value="${part.walls.width}"/>`
            : ''
        }
      </part>`,
      )
      .join('')}
  </object></config>`;
  const projectPath = 'Metadata/project_settings.config';
  const projectType = `<Override PartName="/${projectPath}" ContentType="application/json"/>`;
  return zipSync({
    '[Content_Types].xml': strToU8(types + projectType + '</Types>'),
    '_rels/.rels': strToU8(relationships),
    '3D/3dmodel.model': strToU8(model),
    'Metadata/model_settings.config': strToU8(settings),
    [projectPath]: strToU8(JSON.stringify(project)),
  });
}
