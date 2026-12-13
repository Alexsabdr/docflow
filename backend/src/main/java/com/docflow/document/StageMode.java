package com.docflow.document;

/** How parallel approvers of one stage combine. */
public enum StageMode {
    /** Everyone on the stage must approve, e.g. legal and finance both sign off a contract. */
    ALL,
    /** The first approval is enough, e.g. any of the duty lawyers. */
    ANY
}
