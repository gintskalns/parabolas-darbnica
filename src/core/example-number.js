function exampleNumber(value) {
 return String(Number(value.toPrecision(15))).replace('.', ',').replace('-', '−');
}
