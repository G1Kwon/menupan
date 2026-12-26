import { CANVAS_SIZES } from './view-model.mjs';

export const THEME_OPTIONS = [
  { value: 'light-olive', label: 'Light Olive', korean: '라이트 올리브', accent: '#6f7637' },
  { value: 'deep-green', label: 'Deep Green', korean: '딥 그린', accent: '#c8a24a' },
  { value: 'cream', label: 'Cream', korean: '크림', accent: '#b5602f' },
  { value: 'beige', label: 'Beige', korean: '베이지', accent: '#7a8246' },
  { value: 'cafe-dark', label: 'Cafe Dark', korean: '카페 다크', accent: '#e0b066' },
  { value: 'bistro-light', label: 'Bistro Light', korean: '비스트로 라이트', accent: '#8c2c1f' },
  { value: 'forest-dark', label: 'Forest Dark', korean: '포레스트 다크', accent: '#d0a84d' },
  { value: 'forest-light', label: 'Forest Light', korean: '포레스트 라이트', accent: '#2f4a3a' },
];

export const DEVICE_OPTIONS = [
  { value: 'signage', label: '사이니지 (세로)' },
  { value: 'tablet-land', label: '태블릿 (가로)' },
  { value: 'tablet-port', label: '태블릿 (세로)' },
  { value: 'mobile', label: '모바일' },
  { value: 'auto', label: '자동 (화면 비율)' },
];

// auto는 화면마다 달라지므로 미리보기에서는 태블릿 가로를 대표로 보여준다.
export function previewDevice(device) {
  return device === 'auto' ? 'tablet-land' : device;
}

export function previewSize(device) {
  return CANVAS_SIZES[previewDevice(device)];
}
