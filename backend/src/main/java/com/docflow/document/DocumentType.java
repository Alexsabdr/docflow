package com.docflow.document;

public enum DocumentType {
    CONTRACT("Договор", "ДГ"),
    ORDER("Приказ", "ПР"),
    MEMO("Служебная записка", "СЗ"),
    INVOICE("Счёт на оплату", "СЧ");

    private final String label;
    /** Prefix of the registration number, e.g. ДГ-2026/0042. */
    private final String prefix;

    DocumentType(String label, String prefix) {
        this.label = label;
        this.prefix = prefix;
    }

    public String label() { return label; }
    public String prefix() { return prefix; }
}
