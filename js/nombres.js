// Los nombres de la ley vienen en mayúsculas sostenidas. nombreOracion() los pasa a tipo oración
// y respeta las siglas y los nombres propios de estas listas.
(raiz => {
  const lista = s => s.trim().split(/\s+/);
  const SIGLAS = new Set(lista(`
    ABAE ACA7T ACAV AI API ASEAN ASIC AVP BANAVIH CAMETRO CASS CCA CEAM CED CEET CEI CENAF CENDIS CENIDIC CENIPA CIC CICASI CICPC
    CND CNDC CNEH CNEL CNL CNTI CNTQ CNU CODAI CODECYT COFAE COLOP COMPECOM CONAPDIS CONARE CONATEL CONGEFANB CONPPA CONSALUD
    CONSTRUPATRIA CORPIVENSA CORPOELEC CORPOJUVENTUD CORPOMÉRIDA CORPOZULIA CORSOAUTO COVETEL CRIE CT DANI DD DGCIM DIGESALUD DPS ENAHP ENM
    ESPROMED FANB FARMAPATRIA FEDE FISPOL FONAEM FONDEMI FONDEN FONDOIN FONEP FTS FUNDABIT FUNDACARDIN FUNDACITE FUNDACOMUNAL
    FUNDACUPAZ FUNDALANAVIAL FUNDAMUSICAL FUNDAPROAL FUNDAYACUCHO FUNDEEH FUNDELEC FUNVISIS HH HIDROVEN HUC IA IALA IGT II III IV
    IIAEJ IIPENM INAMEH INAMUJER INAPYMI INASS INATUR INCES INCRET IND INDER INDUGRAM INFOCENTRO INGEOMIN INHRR INIA INN INPARQUES
    INPSASEL INSAI INSOPESCA INTI INZIT IPASME IUE IVIC IVSS LABINCA LABMIRCA LAUICOM LOGICASA MERCAL MINPPAL MINTUR MIPPCI MNOAL MPPAPT
    MPPEE MPPEF MPPOP MPPRIJP MTA OIDIFANB OIIPP ONCTI ONRC ORTHS OTHS PAE PDVAL PESCALBA PETROCASA PGR PMV QUIMBIOTEC REDI SABILVEN SACS
    SADC SAEC SAFONAPP SAHUM SAIME SAPI SATA SCADA SEBIN SEGEN SENCAMER SIAEU SIGC SIGRAS SPNS SSL SUIS SUNACOOP SUNAGRO SUNDDE SUSCERTE
    TELECOM TELESUR TEVES TIC TLS TSJ TV UBV UC UCI UCLA UCV UDO ULA UMBV UNACOM UNATUR UNEARTE UNEFM UNEG UNERMB UNES UNESR UNESUR UNET
    UNETI UNEXCA UNEXEE UNEXPO UNEY UNIF UPS UPSC USB UTE UVH VENAPP VENETUR VENSALUD VTV ZIT`));
  const PROPIOS = new Map(lista(`
    Acosta Alfredo Allende Alvarado Amazonas Amazonia América Américas Andrés Antonio Anzoátegui Apure Aragua Argelia Argimiro Arístides Arnoldo Arvelo
    Asia Ayacucho Baralt Barlovento Barinas Bastidas Bello Bigott Bolívar Briceño Brito Camejo Canaima Carabobo Caracas Caribe Caribia Carlos Carreño Castañeda Cecilio
    Cermeño Chávez Clodosbaldo Cojedes Durban Elbano Eloy Esequibo Europa Ezequiel Falcón Federico Félix Fernández Figueroa Francisco Freire Gabaldón
    Gamero Gilberto Gregorio Guaira Guárico Guayana Guyana Hernández Hipólita Hugo Humberto Iragorry Jesús Jirajara José Juana King Kléber Lara
    Lisandro Ludovico Luis Luther Maneiro Maracaibo María Mario Martin Mérida Miraflores Miranda Monagas Morán Nelson Nora Oceanía Openclaw Orinoco
    Paulo Pedro Rafael Ramia Ramírez Ramirez Rangel Ribas Rivero Rodríguez Rómulo Russián Sáenz Salvador Sayago Semprúm Simón Sucre Suriá Táchira Tamayo Tauca
    Teresa Tiuna Trujillo Tuy Valencia Venezuela Yaracuy Zambrano Zamora Zulia África Ávila Dr Dra`).map(p => [p.toUpperCase(), p]));
  const FRASES = lista(`
    Ministerio_del_Poder_Popular Misión_Ribas Puerto_Cabello Tribunal_Supremo_de_Justicia Fuerza_Armada_Nacional_Bolivariana Plan_de_la_Patria Ministerio_Público Consejo_Nacional_Electoral Asamblea_Nacional
    Distrito_Capital Delta_Amacuro Nueva_Esparta Los_Roques Escuela_Nacional_de_la_Magistratura Argelia_Laya Ludovico_Silva Fruto_Vivas Juan_Vives_Suriá
    Hugo_Chávez_Frías Juan_de_Jesús_Montilla Francisco_de_Miranda Gran_Misión Milicia_Bolivariana Policía_Nacional_Bolivariana Poder_Electoral
    República_Bolivariana_de_Venezuela Oficina_Nacional_de_Presupuesto Venezuela_Renace`).map(f => f.replaceAll('_', ' '));
  const mayuscula = s => s.replace(/\p{L}/u, c => c.toUpperCase());
  const CORTADO = /(?:,|\s(?:a|al|con|de|del|e|el|en|la|las|los|o|para|por|que|sus?|un|una|y))$/i;

  raiz.nombreOracion = texto => {
    let s = (texto || '').trim().replace(/\s+/g, ' ');
    if (!s) return '';
    if (s === s.toUpperCase()) {
      s = s.replace(/[\p{L}\d]+/gu, (w, i) => {
        // Una sola palabra entre paréntesis es una sigla: (LUZ), pero no TRABAJADOR(A) ni (HARDWARE)
        const entre = s[i - 1] === '(' && s[i + w.length] === ')' && s[i - 2] === ' ' && w.length > 2 && !/^(HARDWARE|SOFTWARE|SALA)$/.test(w);
        return SIGLAS.has(w) || entre ? w : PROPIOS.get(w) || w.toLowerCase();
      });
      FRASES.forEach(f => { s = s.replace(new RegExp(`(?<!\\p{L})${f}(?!\\p{L})`, 'giu'), f); });
      s = s.replace(/\bfase i\b/g, 'fase I').replace(/(del ente )(\p{Ll})/gu, (m, a, c) => a + c.toUpperCase());
      s = s.replace(/(?<![\p{L}.])(?:\p{L}\.){2,}/gu, x => x.toUpperCase()); // S.A., C.A.
      s = mayuscula(s).replace(/([.:]\s+)(\p{Ll})/gu, (m, p, c, i, t) => /(?:Dra?|etc|\p{Lu})\.\s*$/u.test(t.slice(0, i + 1)) ? m : p + c.toUpperCase());
    }
    s = s.replace(/(?<!\.\p{L})\.$/u, '');
    return CORTADO.test(s) ? s.replace(/,$/, '') + '…' : s; // la ley corta algunos nombres a mitad de frase
  };
})(typeof window === 'undefined' ? globalThis : window);
